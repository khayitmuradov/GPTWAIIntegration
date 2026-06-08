namespace GPTW.Plus.Api.Models;

/// <summary>
/// Request body for POST /api/videos/generate. Provider defaults to OpenAI when omitted.
/// <c>Size</c> is an exact pixel resolution (e.g. "1280x720") — the value Sora's API expects.
/// </summary>
public sealed record GenerateVideoRequest
{
    public VideoProvider Provider { get; init; } = VideoProvider.OpenAI;
    public string Prompt { get; init; } = string.Empty;
    public string? Model { get; init; } = "sora-2";
    public string? Size { get; init; } = "1280x720";
    public string? Quality { get; init; } = "medium";
    public int DurationSeconds { get; init; } = 6;
}
