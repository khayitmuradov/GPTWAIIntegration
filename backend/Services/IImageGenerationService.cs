using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

public interface IImageGenerationService
{
    Task<GenerateImageResponse> GenerateImageAsync(GenerateImageRequest request, CancellationToken ct);

    /// <summary>Image-to-image editing/transformation from an uploaded source image.</summary>
    Task<EditImageResponse> EditImageAsync(EditImageRequest request, CancellationToken ct);
}
