namespace GPTW.Plus.Api.Models;

/// <summary>Result of a completed video generation job.</summary>
public sealed record GenerateVideoResponse(
    Guid Id,
    string Prompt,
    string Model,
    string FileName,
    string PublicUrl,
    int DurationSeconds,
    string Status,
    DateTime CreatedAt,
    string? AspectRatio = null);
