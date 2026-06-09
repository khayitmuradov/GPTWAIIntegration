namespace GPTW.Plus.Api.Models;

/// <summary>
/// Internal request passed to a provider for image-to-image editing.
/// Built by the endpoint from the uploaded multipart form (not bound directly).
/// </summary>
public sealed class EditImageRequest
{
    public required byte[] ImageBytes { get; init; }
    public required string OriginalFileName { get; init; }
    public required string ContentType { get; init; }

    /// <summary>Public URL of the saved original upload (for history).</summary>
    public required string OriginalImageUrl { get; init; }

    public required string Prompt { get; init; }
    public string? Size { get; init; }
    public string? Quality { get; init; }
    public string? Model { get; init; }
}
