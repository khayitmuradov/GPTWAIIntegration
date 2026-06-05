namespace GPTW.Plus.Api.Models;

public sealed record EditImageResponse(
    string ImageId,
    string Provider,
    string Model,
    string Prompt,
    string OriginalFileName,
    string OriginalImageUrl,
    string GeneratedFileName,
    string PublicUrl,
    long GenerationTimeMs,
    string? Error = null);
