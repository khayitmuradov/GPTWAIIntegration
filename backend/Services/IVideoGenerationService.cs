using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// A video provider (OpenAI Sora / NanoBanana Veo). Both generation and edit return the
/// unified <see cref="VideoResult"/> so generate/edit/compare flows share one shape.
/// </summary>
public interface IVideoGenerationService
{
    Task<VideoResult> GenerateVideoAsync(GenerateVideoRequest request, CancellationToken ct);

    Task<VideoResult> EditVideoAsync(EditVideoRequest request, CancellationToken ct);
}
