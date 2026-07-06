namespace GPTW.Plus.Api.Models;

/// <summary>
/// Request to generate a content-generation prompt from calculated Activate+
/// results plus the user's questionnaire answers. The server does NOT recalculate
/// anything — it only frames the supplied context into a prompt.
/// </summary>
public sealed record PromptGenerationRequest(
    ActivatePlusPromptContext Context,
    IReadOnlyList<PromptQuestionAnswer> Answers);

/// <summary>Calculated Activate+ context that frames the prompt.</summary>
public sealed record ActivatePlusPromptContext(
    string Company,
    string? BenchmarkLabel,
    int? RespondentCount,
    // Passed through from the selected TrustInsight — NOT recomputed here.
    int? DimensionScore,
    string? ComparisonText,
    PromptSuggestion? Suggestion,
    IReadOnlyList<PromptStatementEvidence> Strengths,
    IReadOnlyList<PromptStatementEvidence> Opportunities);

/// <summary>The suggestion the user is building content around.</summary>
public sealed record PromptSuggestion(
    string Title,
    string? Category,
    string? Headline,
    string? Score);

/// <summary>One statement and its favourable score, used as supporting evidence.</summary>
public sealed record PromptStatementEvidence(
    string Text,
    int Score);

/// <summary>
/// One answered clarifying question. Labels are included so the server can compose
/// readable copy without needing to know the questionnaire's option ids.
/// </summary>
public sealed record PromptQuestionAnswer(
    string QuestionId,
    string Question,
    string OptionId,
    string OptionLabel);
