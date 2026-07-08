using System.Text;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Produces a downstream generation prompt from Activate+ results + questionnaire
/// answers.
///
/// This service does NOT talk to OpenAI directly — it distills the request into a
/// compact, story-focused brief and hands it to the shared
/// <see cref="OpenAiTextService"/> (same client, key and model as the rest of the
/// app), which writes the prompt. No recalculation, no persistence.
///
/// The brief deliberately carries only the essentials (company, selected focus,
/// one headline result + benchmark, one top achievement, and the questionnaire
/// answers) rather than the full strengths/opportunities data dump, so the model
/// grasps the main story without being overwhelmed.
/// </summary>
public sealed class PromptGenerationService
{
    // When false (inspection mode), the OpenAI call is skipped and the endpoint echoes the
    // exact brief that WOULD be sent to the model. When true, the brief is sent to OpenAI and
    // the model-authored prompt is returned.
    private static readonly bool CallOpenAi = true;

    private readonly OpenAiTextService openAiText;

    public PromptGenerationService(OpenAiTextService openAiText)
    {
        this.openAiText = openAiText;
    }

    public async Task<PromptGenerationResponse> GenerateAsync(
        PromptGenerationRequest request,
        CancellationToken ct)
    {
        var brief = BuildBrief(request);

        // With OpenAI disabled the request goes nowhere — return the brief (payload) as-is.
        var prompt = CallOpenAi
            ? await openAiText.GeneratePromptAsync(brief, ct)
            : brief;

        return new PromptGenerationResponse(prompt);
    }

    /// <summary>
    /// Assemble the compact "AI context" (the OpenAI user message). Only the story
    /// essentials — no strength/opportunity lists, no long percentage dumps, no
    /// repeated statistics. This is only the INPUT; the model writes the prompt.
    /// </summary>
    private static string BuildBrief(PromptGenerationRequest request)
    {
        var answers = request.Answers ?? [];
        var channel = LabelFor(answers, "content-type", "social media post");
        var tone = LabelFor(answers, "tone", "professional");
        var audience = LabelFor(answers, "audience", "employees");
        var goal = LabelFor(answers, "goal", "celebrate strengths");

        var sb = new StringBuilder();
        sb.Append(BuildContext(request.Context));
        sb.AppendLine();
        sb.AppendLine("Content brief:");
        sb.AppendLine($"- Channel: {channel}");
        sb.AppendLine($"- Tone: {tone}");
        sb.AppendLine($"- Audience: {audience}");
        sb.AppendLine($"- Goal: {goal}");

        return sb.ToString();
    }

    /// <summary>
    /// The compact "AI context" shared by prompt generation and question generation:
    /// company, selected focus, dimension score + benchmark comparison, one top
    /// achievement, and respondent count. Excludes the questionnaire answers. Reused by
    /// QuestionGenerationService so both features frame the model with the same context.
    /// </summary>
    public static string BuildContext(ActivatePlusPromptContext context)
    {
        var suggestion = context.Suggestion;

        var sb = new StringBuilder();
        sb.AppendLine($"Company: {Fallback(context.Company, "the company")}");

        // Selected focus area (title + category) — the angle the user chose.
        var focus = FocusArea(suggestion);
        if (focus is not null)
        {
            sb.AppendLine();
            sb.AppendLine($"Focus area: {focus}");
        }

        // Dimension score + benchmark comparison — passed through from the selected
        // TrustInsight (already calculated in Activate+, never recomputed here).
        if (context.DimensionScore is int dimensionScore)
        {
            sb.AppendLine();
            sb.AppendLine("Dimension score:");
            sb.AppendLine($"{dimensionScore}% favourable");
        }

        if (!string.IsNullOrWhiteSpace(context.ComparisonText))
        {
            sb.AppendLine();
            sb.AppendLine("Benchmark comparison:");
            sb.AppendLine(context.ComparisonText);
        }

        // Top achievement — the single standout statement + its score.
        var achievement = TopAchievement(context.SelectedStatement);
        if (achievement is not null)
        {
            sb.AppendLine();
            sb.AppendLine($"Top achievement: {achievement}");
        }

        return sb.ToString();
    }

    /// <summary>"Title (Category)" when a category is present, else just the title.</summary>
    private static string? FocusArea(PromptSuggestion? suggestion)
    {
        if (suggestion is null || string.IsNullOrWhiteSpace(suggestion.Title))
            return null;
        return string.IsNullOrWhiteSpace(suggestion.Category)
            ? suggestion.Title
            : $"{suggestion.Title} ({suggestion.Category})";
    }

    /// <summary>The selected statement rendered as "text (client% favourable)", or null.</summary>
    private static string? TopAchievement(PromptSelectedStatement? statement)
    {
        if (statement is null || string.IsNullOrWhiteSpace(statement.Text))
            return null;
        return $"\"{statement.Text}\" ({statement.ClientPct}% favourable)";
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
}
