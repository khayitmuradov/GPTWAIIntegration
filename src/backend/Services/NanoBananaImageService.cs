using System.Diagnostics;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Placeholder/mock provider used until real NanoBanana API credentials are available.
/// Preserves the same response shape as a real provider so the architecture stays
/// provider-agnostic.
/// </summary>
public sealed class NanoBananaImageService : IImageGenerationService
{
    private const string PlaceholderImage = "https://placehold.co/1024x1024/png";

    private readonly GenerationHistoryStore history;

    public NanoBananaImageService(GenerationHistoryStore history)
    {
        this.history = history;
    }

    public async Task<GenerateImageResponse> GenerateImageAsync(
        GenerateImageRequest request,
        CancellationToken ct)
    {
        await Task.Delay(1500, ct);

        var fileId = Guid.NewGuid().ToString("N");

        return new GenerateImageResponse(
            ImageId: fileId,
            Provider: "NanoBanana",
            Model: "nanobanana-v1",
            Prompt: request.Prompt,
            FileName: "mock-image.png",
            PublicUrl: PlaceholderImage
        );
    }

    public async Task<EditImageResponse> EditImageAsync(EditImageRequest request, CancellationToken ct)
    {
        var stopwatch = Stopwatch.StartNew();

        // Simulate a small generation delay so the compare flow feels realistic.
        await Task.Delay(1200, ct);

        stopwatch.Stop();

        var fileId = Guid.NewGuid().ToString("N");

        history.Add(new GenerationRecord(
            Id: fileId,
            Prompt: request.Prompt,
            Provider: "NanoBanana",
            Model: "nanobanana-v1",
            GenerationTimeMs: stopwatch.ElapsedMilliseconds,
            EstimatedCost: 0m,
            ImageUrl: PlaceholderImage,
            CreatedAt: DateTime.UtcNow,
            Type: "edit",
            OriginalImageUrl: request.OriginalImageUrl));

        return new EditImageResponse(
            ImageId: fileId,
            Provider: "NanoBanana",
            Model: "nanobanana-v1",
            Prompt: request.Prompt,
            OriginalFileName: request.OriginalFileName,
            OriginalImageUrl: request.OriginalImageUrl,
            GeneratedFileName: "mock-placeholder.png",
            PublicUrl: PlaceholderImage,
            GenerationTimeMs: stopwatch.ElapsedMilliseconds);
    }
}
