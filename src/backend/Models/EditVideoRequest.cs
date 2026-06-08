namespace GPTW.Plus.Api.Models;

/// <summary>
/// Internal service model for a video-to-video edit (mirrors EditImageRequest).
/// The endpoint binds the upload + form fields, then hands this to the service.
/// </summary>
public sealed class EditVideoRequest
{
    public VideoProvider Provider { get; set; } = VideoProvider.OpenAI;

    /// <summary>Source video bytes — held in memory only (never written to disk).</summary>
    public byte[] VideoBytes { get; set; } = [];
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;

    public string Prompt { get; set; } = string.Empty;
    public string Model { get; set; } = "sora-2";

    /// <summary>Requested output size in pixels; null = preserve the source ratio (at 720p).</summary>
    public string? Size { get; set; }

    /// <summary>Aspect ratio inferred from the uploaded source ("16:9"/"9:16"/"1:1"/"unknown").</summary>
    public string? DetectedAspectRatio { get; set; }

    public string? Quality { get; set; } = "medium";
    public int DurationSeconds { get; set; } = 6;
}
