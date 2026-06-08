namespace GPTW.Plus.Api.Models;

/// <summary>
/// Response for POST /api/videos/edit/compare. The single uploaded source's metadata
/// is shared; each provider's generated output is a <see cref="VideoResult"/> (may carry an Error).
/// </summary>
public sealed record CompareVideoEditResponse(
    string SourceFileName,
    string? RequestedAspectRatio,
    string? DetectedAspectRatio,
    IReadOnlyList<VideoResult> Results);
