namespace GPTW.Plus.Api.Models;

/// <summary>
/// Request to generate the clarifying questionnaire. Reuses the same compact
/// Activate+ context as prompt generation — there are no answers yet, since the
/// questions are produced before the user answers them.
/// </summary>
public sealed record GenerateQuestionsRequest(
    ActivatePlusPromptContext Context);
