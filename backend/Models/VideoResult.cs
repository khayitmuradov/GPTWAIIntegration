namespace GPTW.Plus.Api.Models;

/// <summary>
/// Unified result of a single video generation/edit from one provider.
/// Used by generate, edit and (per-entry) compare flows. On failure, <see cref="Error"/>
/// is set and the file/url fields are empty — this is how compare tolerates partial failures.
/// <c>Size</c> is the exact pixel resolution generated; <c>AspectRatio</c> is derived from it.
/// </summary>
public sealed record VideoResult(
    Guid Id,
    VideoProvider Provider,
    string Model,
    string Prompt,
    string FileName,
    string PublicUrl,
    int DurationSeconds,
    string? Size,
    string? AspectRatio,
    long GenerationTimeMs,
    decimal EstimatedCost,
    string Status,
    DateTime CreatedAt,
    string? Error = null);
