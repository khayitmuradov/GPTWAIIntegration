namespace GPTW.Plus.Api.Models;

/// <summary>Response for POST /api/videos/edit (single provider, includes the generated output).</summary>
public sealed record EditVideoResponse(
    Guid VideoId,
    VideoProvider Provider,
    string Prompt,
    string Model,
    string SourceFileName,
    string PublicUrl,
    string FileName,
    string? Size,
    string? RequestedAspectRatio,
    string? DetectedAspectRatio,
    string? AspectRatio,
    string? Quality,
    int DurationSeconds,
    long GenerationTimeMs,
    decimal EstimatedCost,
    string Status,
    string Message);
