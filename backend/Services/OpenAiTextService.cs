using System.Text;
using System.Text.Json;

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

    // System prompt for AI-generated clarifying questions (Activate+). Returns JSON only.
    // The four questions are fixed in topic + order so the downstream prompt-generation brief
    // (which reads answers by content-type/tone/audience/goal) keeps working unchanged.
    private const string QuestionsSystemPrompt =
        """
        You help tailor employer-branding content generated from Great Place To Work Trust Index results.

        From the compact context provided, produce EXACTLY 4 single-choice clarifying questions whose
        answers will steer how the downstream content is generated. Provide exactly ONE question for EACH
        of these four topics, and tag it with the matching "topic" value verbatim:
        - "content-type": the type of content / channel to create.
        - "tone": the tone of voice to use.
        - "audience": the target audience for the content.
        - "goal": the primary goal of the content.

        Tailor each question's wording and its answer options to the specific company, focus area and
        result in the context. Every question must offer between 3 and 5 concise, mutually exclusive options.

        Return ONLY a JSON object with this exact shape — no markdown, no commentary:
        {
          "questions": [
            { "topic": "content-type", "question": "string", "options": ["string", "string", "string"] }
          ]
        }
        Include all four topics ("content-type", "tone", "audience", "goal") exactly once. Each "options"
        array must hold 3 to 5 strings.
        """;

    private readonly HttpClient httpClient;

    public OpenAiTextService(HttpClient httpClient)
    {
        this.httpClient = httpClient;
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
    /// Generate the four clarifying questions as JSON, from the compact Activate+ context.
    /// Reuses the same OpenAI client, key and model. Returns the raw JSON string for the
    /// caller to parse and validate.
    /// </summary>
    public Task<string> GenerateClarifyingQuestionsAsync(string context, CancellationToken ct)
    {
        var userInstruction =
            "Generate the clarifying questions as a JSON object, using ONLY the context below.\n\n" +
            "----- CONTEXT -----\n" +
            context;

        return ChatAsync(QuestionsSystemPrompt, userInstruction, temperature: 0.5, ct, jsonMode: true);
    }

    /// <summary>
    /// The single OpenAI chat/completions call for this service — marketing text, prompt
    /// generation and question generation all flow through here (no duplicated HTTP/parse code).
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
        CancellationToken ct)
    {
        var payload = new Dictionary<string, object>
        {
            ["model"] = Model,
            ["messages"] = messages,
            ["temperature"] = temperature,
        };
        if (jsonMode) payload["response_format"] = new { type = "json_object" };
        if (maxTokens is int max) payload["max_tokens"] = max;

        using var content = new StringContent(
            JsonSerializer.Serialize(payload),
            Encoding.UTF8,
            "application/json");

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

        return generatedText?.Trim()
            ?? "Failed to generate text.";
    }
}

/// <summary>One chat turn (role + text content) for a multi-turn OpenAI request.</summary>
public sealed record OpenAiMessage(string Role, string Content);
