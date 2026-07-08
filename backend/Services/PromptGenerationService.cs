using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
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
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    // Every distinct run of digits in the model copy must be one of the supplied numbers.
    private static readonly Regex DigitGroup = new(@"\d+", RegexOptions.Compiled);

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

        // Attempt 1. A transport/auth failure inside GeneratePromptSlotsAsync throws and is
        // allowed to bubble to the endpoint (→ 500). Copy problems never surface as errors.
        var conversation = new List<OpenAiMessage> { new("user", factsMessage) };
        var json = await openAiText.GeneratePromptSlotsAsync(conversation, ct);

        if (TryBuildValidPrompt(json, facts, out var prompt, out var reasons))
            return new PromptGenerationResponse(prompt);

        // ONE retry — only for validation failures (deserialization failures skip to fallback).
        if (reasons.Count > 0)
        {
            conversation.Add(new("assistant", json));
            conversation.Add(new(
                "user",
                $"Your previous JSON violated the rules: {string.Join("; ", reasons)}. Return corrected JSON only."));

            var retryJson = await openAiText.GeneratePromptSlotsAsync(conversation, ct);
            if (TryBuildValidPrompt(retryJson, facts, out var retryPrompt, out _))
                return new PromptGenerationResponse(retryPrompt);
        }

        // Deterministic C#-built copy — always valid, never an error for the user.
        var fallback = BuildFallbackSlots(facts);
        return new PromptGenerationResponse(
            ImagePromptTemplate.Assemble(facts.FocusArea, fallback, variantSeed: facts.StatementText, brand: facts.Brand));
    }

    /// <summary>
    /// Parse + validate one model response. Returns true (with the assembled prompt) when the
    /// copy is valid. On failure, <paramref name="reasons"/> holds the validation violations to
    /// feed the retry — it is EMPTY when the JSON couldn't be deserialized (signals "no retry").
    /// </summary>
    private static bool TryBuildValidPrompt(
        string json,
        PromptFacts facts,
        out string prompt,
        out IReadOnlyList<string> reasons)
    {
        prompt = string.Empty;
        reasons = [];

        if (!TryParseSlots(json, out var parsed))
            return false; // deserialization failure → empty reasons → skip retry

        var normalized = NormalizeHeadline(parsed);
        var found = Validate(normalized, facts);
        if (found.Count == 0)
        {
            prompt = ImagePromptTemplate.Assemble(facts.FocusArea, normalized, variantSeed: facts.StatementText, brand: facts.Brand);
            return true;
        }

        reasons = found;
        return false;
    }

    /// <summary>Deserialize the copy slots (case-insensitive; tolerates ```json fences).</summary>
    private static bool TryParseSlots(string json, out PromptCopySlots slots)
    {
        slots = new PromptCopySlots(string.Empty, string.Empty, string.Empty);
        PromptCopySlots? parsed;
        try
        {
            parsed = JsonSerializer.Deserialize<PromptCopySlots>(StripFences(json), JsonOptions);
        }
        catch (JsonException)
        {
            return false;
        }

        if (parsed is null
            || string.IsNullOrWhiteSpace(parsed.Headline)
            || string.IsNullOrWhiteSpace(parsed.InsightSentence)
            || string.IsNullOrWhiteSpace(parsed.SupportingMessage))
        {
            return false;
        }

        slots = parsed;
        return true;
    }

    /// <summary>Ensure the headline ends with a period (per the copy contract).</summary>
    private static PromptCopySlots NormalizeHeadline(PromptCopySlots slots)
    {
        var headline = slots.Headline.Trim();
        if (headline.Length > 0 && !headline.EndsWith('.'))
            headline += ".";
        return slots with { Headline = headline };
    }

    /// <summary>
    /// Validate the copy against the supplied facts. Returns the list of violations (empty =
    /// valid). Enforces: the client % appears in both sentences; when a benchmark comparison is
    /// requested, the delta phrase / bracketed benchmark % / benchmark name appear too; the
    /// headline is 1–6 words; and no digit-group appears that isn't one of the supplied numbers.
    /// </summary>
    internal static List<string> Validate(PromptCopySlots slots, PromptFacts facts)
    {
        var reasons = new List<string>();
        var client = $"{facts.ClientPct}%";

        if (!slots.InsightSentence.Contains(client, StringComparison.Ordinal))
            reasons.Add($"insightSentence must contain \"{client}\"");
        if (!slots.SupportingMessage.Contains(client, StringComparison.Ordinal))
            reasons.Add($"supportingMessage must contain \"{client}\"");

        if (facts.IncludeBenchmark && facts.BenchmarkPct is int benchmarkPct && facts.DeltaPp is int deltaPp)
        {
            var deltaPhrase = $"{deltaPp} percentage points";
            var benchmarkBracket = $"({benchmarkPct}%)";
            if (!slots.InsightSentence.Contains(deltaPhrase, StringComparison.Ordinal))
                reasons.Add($"insightSentence must contain \"{deltaPhrase}\"");
            if (!slots.InsightSentence.Contains(benchmarkBracket, StringComparison.Ordinal))
                reasons.Add($"insightSentence must contain \"{benchmarkBracket}\"");
            if (!slots.InsightSentence.Contains(facts.BenchmarkName, StringComparison.OrdinalIgnoreCase))
                reasons.Add($"insightSentence must contain the benchmark name \"{facts.BenchmarkName}\"");
            if (!slots.SupportingMessage.Contains($"{deltaPp} points", StringComparison.Ordinal))
                reasons.Add($"supportingMessage must contain \"{deltaPp} points\"");
        }

        var words = slots.Headline.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (words.Length is < 1 or > 6)
            reasons.Add("headline must be 1-6 words");

        var allowed = new HashSet<string> { facts.ClientPct.ToString() };
        if (facts.BenchmarkPct is int b) allowed.Add(Math.Abs(b).ToString());
        if (facts.DeltaPp is int d) allowed.Add(Math.Abs(d).ToString());

        foreach (var text in new[] { slots.Headline, slots.InsightSentence, slots.SupportingMessage })
        {
            foreach (Match match in DigitGroup.Matches(text))
            {
                if (!allowed.Contains(match.Value))
                {
                    reasons.Add($"contains a number that was not supplied: {match.Value}");
                    break;
                }
            }
        }

        return reasons;
    }

    /// <summary>
    /// Deterministic copy built entirely in C# — the fallback when the model can't produce valid
    /// JSON twice. Passes <see cref="Validate"/> by construction.
    /// </summary>
    internal static PromptCopySlots BuildFallbackSlots(PromptFacts facts)
    {
        var headline = $"{Capitalise(facts.FocusArea)} Matters.";

        string insight, support;
        if (facts.StatementText is { } statement)
        {
            var claim = statement.Trim().TrimEnd('.');
            insight = $"{facts.ClientPct}% of employees agree: \"{claim}\"";
            support = $"{facts.ClientPct}% of our people agree: \"{claim}\"";
            if (facts.IncludeBenchmark && facts.BenchmarkPct is int benchmarkPct && facts.DeltaPp is int deltaPp)
            {
                insight += $", {deltaPp} percentage points above the {facts.BenchmarkName} benchmark ({benchmarkPct}%)";
                support += $", {deltaPp} points above the {facts.BenchmarkName} benchmark";
            }
            insight += ".";
            support += ".";
        }
        else
        {
            insight = $"{facts.ClientPct}% of employees rate {facts.FocusArea} favourably.";
            support = $"{facts.ClientPct}% of our people rate {facts.FocusArea} favourably.";
        }

        return new PromptCopySlots(headline, insight, support);
    }

    /// <summary>Upper-case the first character (headline casing); leaves the rest untouched.</summary>
    private static string Capitalise(string value)
    {
        var trimmed = value.Trim();
        if (trimmed.Length == 0) return trimmed;
        return char.ToUpperInvariant(trimmed[0]) + trimmed[1..];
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
    internal static string BuildFactsMessage(PromptFacts facts)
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

        // Brand context (facts only — the JSON contract + number rules in the system prompt are unchanged).
        if (facts.Brand is { } brand)
        {
            if (brand.ToneOfVoice is { Count: > 0 })
                sb.AppendLine($"Brand tone of voice: {string.Join(", ", brand.ToneOfVoice)}");
            if (!string.IsNullOrWhiteSpace(brand.BrandName))
                sb.AppendLine($"Brand name: {brand.BrandName}");
        }

        return sb.ToString();
    }

    /// <summary>
    /// Normalise the request into the facts both the model prompt and the deterministic
    /// fallback consume. Benchmark comparison is included only for statement-level suggestions
    /// with a delta of at least 3pp; dimension-level suggestions use the dimension score as the
    /// stat with no benchmark numbers.
    /// </summary>
    internal static PromptFacts BuildFacts(PromptGenerationRequest request)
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
                Goal: goal,
                Brand: ctx.BrandProfile);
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
            Goal: goal,
            Brand: ctx.BrandProfile);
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
    internal sealed record PromptFacts(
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
        string Goal,
        BrandProfile? Brand = null);
}
