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

    // System prompt for the Activate+ prompt-generation feature. The model's ONLY job is
    // to produce ONE generation prompt for downstream image/video/text models — not content.
    private const string PromptBuilderSystemPrompt =
        """
        You are an expert prompt engineer working inside an employer-branding content pipeline.

        Your ONLY output is a single, ready-to-use generation prompt that a downstream AI model
        (text, image, or video) will consume to create the finished piece. You never write the
        finished content yourself — no posts, captions, headlines, slogans, or copy.

        Craft the prompt so the downstream model will:
        - tell ONE coherent, human story built around the selected focus area, instead of
          summarising or listing data
        - naturally reflect the requested channel, tone, audience and goal, so the intent is
          unmistakable to the downstream model
        - feel authentic and people-first, in a credible, professional Great Place To Work voice

        Mandatory evidence — the prompt you write MUST always incorporate EVERY one of these
        Trust Index metrics whenever they appear in the brief, as the primary evidence for the story:
        - the Dimension Score percentage
        - the Benchmark Comparison (for example "-18pp below sector average")
        - the Top Achievement percentage AND its statement

        Rules for using the metrics:
        - Include all of them; never drop a metric that is present in the brief.
        - Reproduce every percentage and comparison EXACTLY as supplied. Never invent, round,
          reinterpret, or alter a number.
        - Weave them naturally into the creative direction as supporting evidence for the story —
          do not list them mechanically or dump them as a block of statistics.

        Other rules for the prompt you write:
        - Make it self-contained: state WHAT to create, for WHOM, in WHAT tone, on WHICH channel,
          and the story angle to take — enough that the downstream model needs no other context.
        - Stay faithful to the supplied facts. Never invent data, awards, quotes or claims.
        - Do NOT merely restate or reformat the brief. Synthesise it into a directive, story-led
          creative instruction for the downstream model.

        Output format:
        - Return ONLY the prompt text.
        - Plain text only: no markdown, no headings, no bullet points, no preamble, no explanation,
          and no surrounding quotes.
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
    /// Turn a fully-assembled brief into a single generation prompt for downstream
    /// image/video/text models. Reuses the same OpenAI client, key and model as
    /// marketing-text generation. Returns plain text only.
    /// </summary>
    public Task<string> GeneratePromptAsync(string brief, CancellationToken ct)
    {
        // Wrapping instruction placed immediately before the (unchanged) brief, framing it
        // as source material and reinforcing the single-prompt, story-led output.
        var userInstruction =
            "Using ONLY the brief below as source material, write the single downstream " +
            "generation prompt described in your instructions. Turn it into one coherent, " +
            "story-led creative directive — do not restate the brief, and return only the " +
            "prompt text.\n\n" +
            "----- BRIEF -----\n" +
            brief;

        return ChatAsync(PromptBuilderSystemPrompt, userInstruction, temperature: 0.4, ct);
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
    private async Task<string> ChatAsync(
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

        object payload = jsonMode
            ? new { model = Model, messages, temperature, response_format = new { type = "json_object" } }
            : new { model = Model, messages, temperature };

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
