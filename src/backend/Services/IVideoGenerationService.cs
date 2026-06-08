using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

public interface IVideoGenerationService
{
    Task<GenerateVideoResponse> GenerateVideoAsync(
        GenerateVideoRequest request,
        CancellationToken ct);
}
