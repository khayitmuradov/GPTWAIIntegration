namespace GPTW.Plus.Api.Models;

/// <summary>
/// Request to generate a content-generation prompt from calculated Activate+
/// results plus the user's questionnaire answers. The server does NOT recalculate
/// anything — it only frames the supplied context into a prompt.
/// </summary>
public sealed record PromptGenerationRequest(
    ActivatePlusPromptContext Context,
    IReadOnlyList<PromptQuestionAnswer> Answers);

/// <summary>Calculated Activate+ context that frames the prompt. All numbers are
/// passed through from the calculated TrustInsight/StatementScore — NOT recomputed here.</summary>
public sealed record ActivatePlusPromptContext(
    string Company,
    // Benchmark cohort name, e.g. "UK Best Workplaces" (fallback "sector benchmark").
    string BenchmarkName,
    // The selected suggestion's statement, or null for dimension-level suggestions.
    PromptSelectedStatement? SelectedStatement,
    int? DimensionScore,
    string? DimensionName,
    string? ComparisonText,
    PromptSuggestion? Suggestion,
    // Optional brand profile to steer generation; null → current behavior.
    BrandProfile? BrandProfile = null);

/// <summary>The suggestion the user is building content around.</summary>
public sealed record PromptSuggestion(
    string Title,
    string? Category);

/// <summary>The specific statement behind the selected suggestion (all integers).</summary>
public sealed record PromptSelectedStatement(
    string Text,
    int ClientPct,
    int BenchmarkPct,
    int DeltaPp);

/// <summary>
/// One answered clarifying question. Labels are included so the server can compose
/// readable copy without needing to know the questionnaire's option ids.
/// </summary>
public sealed record PromptQuestionAnswer(
    string QuestionId,
    string Question,
    string OptionId,
    string OptionLabel);
