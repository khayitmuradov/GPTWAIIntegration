namespace GPTW.Plus.Api.Models;

/// <summary>Request for POST /api/videos/compare (runs both providers). Size is a pixel resolution.</summary>
public sealed record CompareVideoRequest(
    string Prompt,
    string? Size = "1280x720",
    string? Quality = "medium",
    int DurationSeconds = 6);
