using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace GPTW.Plus.Api.Services;

public sealed class OpenAiTextService
{
    private const string Model = "gpt-4.1-mini";

    // System prompt for finished marketing copy (existing text-generation feature).
    private const string MarketingSystemPrompt =
        """
        You are a professional workplace branding copywriter.

        Generate:
        - short marketing slogans
        - workplace celebration text
        - LinkedIn banner wording
        - employee culture messaging

        Keep responses concise and professional.
        Return only the generated text.
        """;

    // System prompt for the Activate+ "Best Strength" insight.
    private const string BestStrengthSystemPrompt =
        "You are a workplace culture strategist and employer brand consultant. You write sharp, " +
        "data-led insights for HR leaders — not corporate fluff. Be specific, honest, and actionable.";

    // System prompt for Activate+ prompt generation. The model no longer writes the whole
    // image prompt — C# owns the fixed skeleton (see ImagePromptTemplate) and the model only
    // fills three short copy slots, returned as JSON.
    private const string PromptBuilderSystemPrompt =
        """
        You write short copy fragments for premium employer-branding social media posts for
        Great Place To Work certified companies. UK English spelling (organisation, favourable).
        You will receive survey facts. Respond with ONLY a valid JSON object, no markdown, no
        extra keys:
        {
          "headline": "...",          // 2-4 punchy words ending with a period, e.g. "Fairness Matters."
          "insightSentence": "...",   // ONE sentence, third person ("of employees"), stating the stat
                                      // in natural language derived from the statement text.
          "supportingMessage": "..."  // ONE warm sentence, first-person plural ("our people"),
                                      // restating the stat.
        }
        Hard rules:
        - insightSentence MUST contain the client score percentage exactly as supplied (e.g. "59%").
          When the facts include a benchmark comparison, it MUST also contain the delta written as
          "N percentage points", the absolute benchmark percentage in brackets (e.g. "(43%)"), and
          the benchmark name.
        - supportingMessage MUST contain the client score percentage, and when a comparison is
          supplied, the delta written as "N points".
        - Never invent numbers. Never mention numbers you were not given.
        - Rephrase the statement naturally (e.g. "receive a fair share of the profits made by
          the organisation" -> "feel fairly rewarded for their work") but keep its meaning exact.
        """;

    // Brand-guidelines extraction reads a PDF file input; gpt-4.1-mini accepts base64 PDF file
    // parts on chat/completions (verified), so no separate model or rasterisation is needed.
    private const string BrandExtractionModel = "gpt-4.1-mini";

    private const string BrandExtractionSystemPrompt =
        """
        You are a brand-guidelines analyst. You receive a company's brand guideline document
        (often design-heavy, with color swatches, font samples and image examples). Extract a
        machine-usable brand profile. Respond with ONLY a valid JSON object matching exactly
        this schema, no markdown:
        {
          "brandName": "string|null",
          "colors": { "primary": "#RRGGBB", "secondary": "#RRGGBB|null", "accents": ["#RRGGBB"] },
          "typography": { "primaryFont": "string|null", "styleDescription": "string" },
          "toneOfVoice": ["string"],
          "imageryStyle": "string",
          "avoid": ["string"]
        }
        Rules:
        - Colors: report the actual hex codes if printed in the document; if only swatches are
          visible, estimate the hex from the swatch. primary = the single most dominant brand color.
        - typography.styleDescription: describe the typographic feel in words an image model
          understands (weight, serif/sans, mood) — do this even if you can name the exact font.
        - toneOfVoice: adjectives the document uses or implies for how the brand speaks.
        - imageryStyle: summarise photography/illustration rules (lighting, candid vs posed,
          color grading, composition).
        - avoid: explicit "don't" rules only (e.g. "never place logo on busy backgrounds").
        - If something is genuinely absent from the document, use null / empty array. Never invent.
        """;

    private readonly HttpClient httpClient;
    private readonly ILogger<OpenAiTextService> logger;

    public OpenAiTextService(HttpClient httpClient, ILogger<OpenAiTextService> logger)
    {
        this.httpClient = httpClient;
        this.logger = logger;
    }

    public Task<string> GenerateMarketingTextAsync(
        string userText,
        string? imageUrl,
        CancellationToken ct)
    {
        // With an image, send multimodal content (text + image_url) so gpt-4.1-mini can
        // see the picture; without one, send a plain string (identical to text-only behavior).
        object userContent = string.IsNullOrWhiteSpace(imageUrl)
            ? userText
            : new object[]
            {
                new { type = "text", text = userText },
                new { type = "image_url", image_url = new { url = imageUrl } },
            };

        return ChatAsync(MarketingSystemPrompt, userContent, temperature: 0.8, ct);
    }

    /// <summary>
    /// Generate the short celebratory "Best Strength" post copy from the supplied user prompt.
    /// Reuses the same OpenAI client, key and model; returns the finished copy text.
    /// </summary>
    public Task<string> GenerateBestStrengthPostAsync(string userPrompt, CancellationToken ct) =>
        ChatAsync(BestStrengthSystemPrompt, userPrompt, temperature: 0.7, ct);

    /// <summary>
    /// Generate the three copy slots (headline / insightSentence / supportingMessage) as a
    /// JSON object. The caller owns the conversation (facts message, plus an optional
    /// assistant reply + correction message on retry); this prepends the system prompt and
    /// returns the raw JSON string for the caller to validate. Reuses the same client/key/model.
    /// </summary>
    public Task<string> GeneratePromptSlotsAsync(
        IReadOnlyList<OpenAiMessage> conversation,
        CancellationToken ct)
    {
        var messages = new List<object>(conversation.Count + 1)
        {
            new { role = "system", content = (object)PromptBuilderSystemPrompt },
        };
        foreach (var message in conversation)
            messages.Add(new { role = message.Role, content = (object)message.Content });

        return PostChatAsync(
            messages.ToArray(),
            temperature: 0.4,
            maxTokens: 350,
            jsonMode: true,
            ct);
    }

    /// <summary>
    /// Extract a brand profile from a PDF. Sends the PDF as a base64 file content part alongside
    /// the extraction instruction and returns the raw JSON string for the caller to deserialize
    /// and validate. Reuses the same client/key; pins the extraction model.
    /// </summary>
    public Task<string> ExtractBrandProfileAsync(byte[] pdfBytes, string filename, CancellationToken ct)
    {
        var dataUrl = "data:application/pdf;base64," + Convert.ToBase64String(pdfBytes);

        object userContent = new object[]
        {
            new { type = "text", text = "Extract the brand profile from this brand guidelines PDF." },
            new { type = "file", file = new { filename, file_data = dataUrl } },
        };

        var messages = new object[]
        {
            new { role = "system", content = (object)BrandExtractionSystemPrompt },
            new { role = "user", content = userContent },
        };

        return PostChatAsync(
            messages,
            temperature: 0.2,
            maxTokens: 800,
            jsonMode: true,
            ct,
            model: BrandExtractionModel);
    }

    /// <summary>
    /// The single-turn OpenAI chat/completions call for marketing text (system + one user
    /// message). Prompt-slot generation uses the multi-turn <see cref="PostChatAsync"/> path.
    /// When <paramref name="jsonMode"/> is set, OpenAI is asked for a JSON object response.
    /// </summary>
    private Task<string> ChatAsync(
        string systemPrompt,
        object userContent,
        double temperature,
        CancellationToken ct,
        bool jsonMode = false)
    {
        var messages = new object[]
        {
            new { role = "system", content = systemPrompt },
            new { role = "user", content = userContent },
        };

        return PostChatAsync(messages, temperature, maxTokens: null, jsonMode, ct);
    }

    /// <summary>
    /// The single OpenAI chat/completions POST + parse. Takes a pre-built messages array so
    /// callers can drive multi-turn conversations (e.g. a validation retry). Optional
    /// <paramref name="maxTokens"/> and <paramref name="jsonMode"/> are added to the payload
    /// only when set.
    /// </summary>
    private async Task<string> PostChatAsync(
        object[] messages,
        double temperature,
        int? maxTokens,
        bool jsonMode,
        CancellationToken ct,
        string? model = null)
    {
        var payload = new Dictionary<string, object>
        {
            ["model"] = model ?? Model,
            ["messages"] = messages,
            ["temperature"] = temperature,
        };
        if (jsonMode) payload["response_format"] = new { type = "json_object" };
        if (maxTokens is int max) payload["max_tokens"] = max;

        var body = JsonSerializer.Serialize(payload);

        // Serializing the messages array is only worth it when Debug logging is on.
        if (logger.IsEnabled(LogLevel.Debug))
            logger.LogDebug("OpenAI request messages: {Messages}", JsonSerializer.Serialize(messages));

        using var content = new StringContent(body, Encoding.UTF8, "application/json");

        using var response = await httpClient.PostAsync(
            "chat/completions",
            content,
            ct);

        var raw = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                $"Text generation failed: {raw}");
        }

        using var document = JsonDocument.Parse(raw);

        var generatedText =
            document.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

        if (logger.IsEnabled(LogLevel.Debug))
            logger.LogDebug("OpenAI response content: {Content}", generatedText);

        return generatedText?.Trim()
            ?? "Failed to generate text.";
    }
}

/// <summary>One chat turn (role + text content) for a multi-turn OpenAI request.</summary>
public sealed record OpenAiMessage(string Role, string Content);
