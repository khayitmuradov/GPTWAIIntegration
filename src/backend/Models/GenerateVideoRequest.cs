namespace GPTW.Plus.Api.Models;

/// <summary>Request body for POST /api/videos/generate.</summary>
public sealed record GenerateVideoRequest(
    string Prompt,
    string? Model = "sora",
    string? AspectRatio = "16:9",
    string? Quality = "medium",
    int DurationSeconds = 5);
