namespace GPTW.Plus.Api.Models;

/// <summary>Response for POST /api/videos/edit (includes the generated output).</summary>
public sealed record EditVideoResponse(
    Guid VideoId,
    string Prompt,
    string Model,
    string SourceFileName,
    string PublicUrl,
    string FileName,
    string? RequestedAspectRatio,
    string? DetectedAspectRatio,
    string? AspectRatio,
    string? Quality,
    int DurationSeconds,
    long GenerationTimeMs,
    decimal EstimatedCost,
    string Status,
    string Message);
