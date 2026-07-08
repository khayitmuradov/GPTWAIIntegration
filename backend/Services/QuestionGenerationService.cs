using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Generates the Activate+ clarifying questionnaire with OpenAI.
///
/// Reuses the SAME compact AI context as <see cref="PromptGenerationService"/>
/// (<see cref="PromptGenerationService.BuildContext"/>) and the shared
/// <see cref="OpenAiTextService"/> (same client, key, model). The model returns JSON,
/// which this service parses and validates into exactly 4 single-choice questions with
/// 3–5 options each.
///
/// The four questions are assigned the fixed ids "content-type", "tone", "audience" and
/// "goal" by position, matching the order requested of the model. This keeps the
/// downstream prompt-generation brief — which reads answers by those ids — working
/// unchanged. No recalculation, no persistence.
/// </summary>
public sealed class QuestionGenerationService
{
    // Fixed question ids/topics, in order. Must match the order in QuestionsSystemPrompt AND
    // the ids PromptGenerationService.BuildBrief reads.
    private static readonly string[] QuestionIds = ["content-type", "tone", "audience", "goal"];
    private const int QuestionCount = 4;
    private const int MinOptions = 3;
    private const int MaxOptions = 5;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly OpenAiTextService openAiText;

    public QuestionGenerationService(OpenAiTextService openAiText)
    {
        this.openAiText = openAiText;
    }

    public async Task<GenerateQuestionsResponse> GenerateAsync(
        ActivatePlusPromptContext context,
        CancellationToken ct)
    {
        var json = await openAiText.GenerateClarifyingQuestionsAsync(BuildContext(context), ct);
        return Map(Parse(json));
    }

    /// <summary>Compact context for question generation. (Removed with this service in Phase 4.)</summary>
    private static string BuildContext(ActivatePlusPromptContext context)
    {
        var sb = new System.Text.StringBuilder();
        sb.AppendLine($"Company: {(string.IsNullOrWhiteSpace(context.Company) ? "the company" : context.Company)}");

        var focus = context.Suggestion?.Category ?? context.DimensionName;
        if (!string.IsNullOrWhiteSpace(focus))
            sb.AppendLine($"Focus area: {focus}");

        if (context.SelectedStatement is { } stmt)
            sb.AppendLine($"Top statement: \"{stmt.Text}\" ({stmt.ClientPct}% favourable)");
        else if (context.DimensionScore is int score)
            sb.AppendLine($"Dimension score: {score}% favourable");

        if (!string.IsNullOrWhiteSpace(context.ComparisonText))
            sb.AppendLine($"Benchmark comparison: {context.ComparisonText}");

        return sb.ToString();
    }

    private static IReadOnlyList<RawQuestion> Parse(string json)
    {
        RawQuestionSet? parsed;
        try
        {
            parsed = JsonSerializer.Deserialize<RawQuestionSet>(json, JsonOptions);
        }
        catch (JsonException ex)
        {
            throw new InvalidOperationException($"Question generation returned invalid JSON: {json}", ex);
        }

        if (parsed?.Questions is { Count: >= QuestionCount } questions)
            return questions;

        throw new InvalidOperationException($"Question generation did not return {QuestionCount} questions: {json}");
    }

    private static GenerateQuestionsResponse Map(IReadOnlyList<RawQuestion> rawQuestions)
    {
        // Index by the model-provided topic key, NOT by array position — so a reordered
        // response can't mislabel answers. First occurrence of each known topic wins.
        var byTopic = new Dictionary<string, RawQuestion>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in rawQuestions)
        {
            var topic = raw.Topic?.Trim();
            if (!string.IsNullOrEmpty(topic) && QuestionIds.Contains(topic, StringComparer.OrdinalIgnoreCase)
                && !byTopic.ContainsKey(topic))
            {
                byTopic[topic] = raw;
            }
        }

        // Emit in the canonical order, keyed by the fixed ids the downstream brief reads.
        var questions = new List<ClarifyingQuestion>(QuestionIds.Length);
        foreach (var id in QuestionIds)
        {
            if (!byTopic.TryGetValue(id, out var raw) || string.IsNullOrWhiteSpace(raw.Question))
                throw new InvalidOperationException($"Question generation is missing the '{id}' question.");

            var labels = (raw.Options ?? [])
                .Where(o => !string.IsNullOrWhiteSpace(o))
                .Select(o => o.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(MaxOptions)
                .ToList();

            if (labels.Count < MinOptions)
                throw new InvalidOperationException($"The '{id}' question has fewer than {MinOptions} options.");

            var options = labels
                .Select((label, index) => new ClarifyingOption($"{id}-{index + 1}", label))
                .ToList();

            questions.Add(new ClarifyingQuestion(id, raw.Question.Trim(), options));
        }

        return new GenerateQuestionsResponse(questions);
    }

    // The shape the model returns: a topic key + question text + option labels. The topic
    // (not the array position) determines which fixed id each question is assigned above.
    private sealed record RawQuestionSet(IReadOnlyList<RawQuestion>? Questions);
    private sealed record RawQuestion(string? Topic, string? Question, IReadOnlyList<string>? Options);
}
