namespace GPTW.Plus.Api.Models;

/// <summary>Response for POST /api/videos/compare — one entry per provider (may carry an Error).</summary>
public sealed record CompareVideosResponse(IReadOnlyList<VideoResult> Results);
