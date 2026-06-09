namespace GPTW.Plus.Api.Models;

/// <summary>
/// Unified view over generated_images + generated_texts + generated_videos for the Kanban
/// dashboard. Not a table — projected on demand from the existing entities. Video-specific
/// fields are trailing/optional so image and text projections are unaffected.
/// </summary>
public sealed record SocialPostItem(
    Guid Id,
    string Type,
    string Status,
    string Prompt,
    string Provider,
    string Model,
    string? ImageUrl,
    string? OriginalImageUrl,
    string? GeneratedText,
    long GenerationTimeMs,
    decimal EstimatedCost,
    bool IsComparisonResult,
    string? Size,
    string? Quality,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string? VideoUrl = null,
    int? DurationSeconds = null,
    string? AspectRatio = null,
    bool IsEdit = false);
