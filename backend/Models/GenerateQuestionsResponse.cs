namespace GPTW.Plus.Api.Models;

/// <summary>The AI-generated clarifying questionnaire: exactly 4 single-choice questions.</summary>
public sealed record GenerateQuestionsResponse(
    IReadOnlyList<ClarifyingQuestion> Questions);

/// <summary>One single-choice clarifying question with 3–5 options.</summary>
public sealed record ClarifyingQuestion(
    string Id,
    string Question,
    IReadOnlyList<ClarifyingOption> Options);

/// <summary>One answer option (id + display label).</summary>
public sealed record ClarifyingOption(
    string Id,
    string Label);
