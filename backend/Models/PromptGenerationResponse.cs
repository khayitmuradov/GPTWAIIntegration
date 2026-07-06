namespace GPTW.Plus.Api.Models;

/// <summary>
/// The generated content-generation prompt. Placeholder for now (composed
/// server-side from the request, no AI provider); a later phase swaps the source
/// for a real model while keeping this shape.
/// </summary>
public sealed record PromptGenerationResponse(
    string Prompt);
