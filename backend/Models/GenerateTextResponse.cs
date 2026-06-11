namespace GPTW.Plus.Api.Models;

public sealed record GenerateTextResponse(
    string GeneratedText,
    string? ImageUrl = null);