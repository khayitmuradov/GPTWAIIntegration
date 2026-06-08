namespace GPTW.Plus.Api.Models;

/// <summary>Service result for a completed video-edit generation (before persistence).</summary>
public sealed record VideoEditResult(
    Guid Id,
    string Model,
    string FileName,
    string PublicUrl,
    string? EffectiveAspect,
    int DurationSeconds,
    long GenerationTimeMs);
