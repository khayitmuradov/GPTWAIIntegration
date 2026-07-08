using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Produces the downstream image-generation prompt from Activate+ results + questionnaire
/// answers using a fixed template + JSON slot-filling:
///
///   1. Distil the request into plain survey facts (BuildFacts / BuildFactsMessage).
///   2. Ask <see cref="OpenAiTextService"/> for three short copy slots as JSON.
///   3. Interpolate the slots into the fixed <see cref="ImagePromptTemplate"/> skeleton.
///
/// C# owns the prompt skeleton and every number; the model only writes copy. No
/// recalculation, no persistence.
/// </summary>
public sealed class PromptGenerationService
{
    // When false (inspection mode), the OpenAI call is skipped and the endpoint echoes the
    // exact facts that WOULD be sent to the model. When true, the slots are generated and the
    // assembled prompt is returned.
    private static readonly bool CallOpenAi = true;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly OpenAiTextService openAiText;

    public PromptGenerationService(OpenAiTextService openAiText)
    {
        this.openAiText = openAiText;
    }

    public async Task<PromptGenerationResponse> GenerateAsync(
        PromptGenerationRequest request,
        CancellationToken ct)
    {
        var facts = BuildFacts(request);
        var factsMessage = BuildFactsMessage(facts);

        // With OpenAI disabled the request goes nowhere — return the facts (payload) as-is.
        if (!CallOpenAi)
            return new PromptGenerationResponse(factsMessage);

        var conversation = new List<OpenAiMessage> { new("user", factsMessage) };
        var json = await openAiText.GeneratePromptSlotsAsync(conversation, ct);

        var slots = ParseSlots(json);
        var prompt = ImagePromptTemplate.Assemble(facts.FocusArea, slots);
        return new PromptGenerationResponse(prompt);
    }

    /// <summary>Deserialize the copy slots (case-insensitive; tolerates ```json fences).</summary>
    private static PromptCopySlots ParseSlots(string json)
    {
        PromptCopySlots? slots;
        try
        {
            slots = JsonSerializer.Deserialize<PromptCopySlots>(StripFences(json), JsonOptions);
        }
        catch (JsonException ex)
        {
            throw new InvalidOperationException($"Prompt slot generation returned invalid JSON: {json}", ex);
        }

        if (slots is null
            || string.IsNullOrWhiteSpace(slots.Headline)
            || string.IsNullOrWhiteSpace(slots.InsightSentence)
            || string.IsNullOrWhiteSpace(slots.SupportingMessage))
        {
            throw new InvalidOperationException($"Prompt slot generation returned incomplete JSON: {json}");
        }

        return slots;
    }

    /// <summary>Strip a leading/trailing markdown code fence (```json … ```), if present.</summary>
    private static string StripFences(string json)
    {
        var trimmed = json.Trim();
        if (!trimmed.StartsWith("```", StringComparison.Ordinal))
            return trimmed;

        var firstNewline = trimmed.IndexOf('\n');
        if (firstNewline >= 0)
            trimmed = trimmed[(firstNewline + 1)..];
        if (trimmed.EndsWith("```", StringComparison.Ordinal))
            trimmed = trimmed[..^3];

        return trimmed.Trim();
    }

    /// <summary>The plain survey facts sent to the model (numbers only; no prose).</summary>
    private static string BuildFactsMessage(PromptFacts facts)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Company: {facts.Company}");
        sb.AppendLine($"Focus area: {facts.FocusArea}");

        if (facts.StatementText is not null)
        {
            sb.AppendLine($"Statement: \"{facts.StatementText}\"");
            sb.AppendLine($"Client score: {facts.ClientPct}%");
        }
        else
        {
            sb.AppendLine($"Dimension score: {facts.ClientPct}%");
        }

        if (facts.IncludeBenchmark && facts.BenchmarkPct is int benchmarkPct && facts.DeltaPp is int deltaPp)
        {
            sb.AppendLine($"Benchmark ({facts.BenchmarkName}): {benchmarkPct}%");
            sb.AppendLine($"Delta: {deltaPp}pp");
        }

        sb.AppendLine($"Include benchmark comparison: {(facts.IncludeBenchmark ? "yes" : "no")}");
        sb.AppendLine($"Tone: {facts.Tone} / Audience: {facts.Audience} / Channel: {facts.Channel} / Goal: {facts.Goal}");

        return sb.ToString();
    }

    /// <summary>
    /// Normalise the request into the facts both the model prompt and the deterministic
    /// fallback consume. Benchmark comparison is included only for statement-level suggestions
    /// with a delta of at least 3pp; dimension-level suggestions use the dimension score as the
    /// stat with no benchmark numbers.
    /// </summary>
    private static PromptFacts BuildFacts(PromptGenerationRequest request)
    {
        var ctx = request.Context;
        var answers = request.Answers ?? [];

        var channel = LabelFor(answers, "content-type", "social media post");
        var tone = LabelFor(answers, "tone", "professional");
        var audience = LabelFor(answers, "audience", "employees");
        var goal = LabelFor(answers, "goal", "celebrate strengths");

        var company = Fallback(ctx.Company, "the company");
        var focusArea = FirstNonBlank(ctx.Suggestion?.Category, ctx.DimensionName) ?? "fairness";
        var benchmarkName = Fallback(ctx.BenchmarkName, "sector benchmark");

        if (ctx.SelectedStatement is { } stmt)
        {
            return new PromptFacts(
                Company: company,
                FocusArea: focusArea,
                StatementText: stmt.Text,
                ClientPct: stmt.ClientPct,
                BenchmarkPct: stmt.BenchmarkPct,
                DeltaPp: stmt.DeltaPp,
                BenchmarkName: benchmarkName,
                IncludeBenchmark: stmt.DeltaPp >= 3,
                Tone: tone,
                Audience: audience,
                Channel: channel,
                Goal: goal);
        }

        // Dimension-level suggestion: no single statement, so use the dimension score.
        return new PromptFacts(
            Company: company,
            FocusArea: focusArea,
            StatementText: null,
            ClientPct: ctx.DimensionScore ?? 0,
            BenchmarkPct: null,
            DeltaPp: null,
            BenchmarkName: benchmarkName,
            IncludeBenchmark: false,
            Tone: tone,
            Audience: audience,
            Channel: channel,
            Goal: goal);
    }

    /// <summary>The chosen option label for a question id, or a fallback.</summary>
    private static string LabelFor(IReadOnlyList<PromptQuestionAnswer> answers, string questionId, string fallback)
    {
        var label = answers
            .FirstOrDefault(a => string.Equals(a.QuestionId, questionId, StringComparison.OrdinalIgnoreCase))
            ?.OptionLabel;
        return string.IsNullOrWhiteSpace(label) ? fallback : label;
    }

    private static string Fallback(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value;

    private static string? FirstNonBlank(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();

    /// <summary>The normalised facts distilled from a prompt-generation request.</summary>
    private sealed record PromptFacts(
        string Company,
        string FocusArea,
        string? StatementText,
        int ClientPct,
        int? BenchmarkPct,
        int? DeltaPp,
        string BenchmarkName,
        bool IncludeBenchmark,
        string Tone,
        string Audience,
        string Channel,
        string Goal);
}
