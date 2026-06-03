using GPTW.Plus.Api.Models;
using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace GPTW.Plus.Api.Services;

public sealed class OpenAiImageService : IImageGenerationService
{
    private readonly HttpClient httpClient;
    private readonly IWebHostEnvironment env;
    private readonly GenerationHistoryStore history;

    public OpenAiImageService(HttpClient httpClient, IWebHostEnvironment env, GenerationHistoryStore history)
    {
        this.httpClient = httpClient;
        this.env = env;
        this.history = history;
    }

    public async Task<GenerateImageResponse> GenerateImageAsync(GenerateImageRequest request, CancellationToken ct)
    {
        var payload = new
        {
            model = request.Model ?? "gpt-image-2",
            prompt = request.Prompt,
            n = request.N,
            size = request.Size,
            quality = request.Quality
        };

        using var content = new StringContent(
            JsonSerializer.Serialize(payload),
            Encoding.UTF8,
            "application/json");

        using var response = await httpClient.PostAsync("images/generations", content, ct);
        var raw = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"OpenAI error: {(int)response.StatusCode} {response.ReasonPhrase}\n{raw}");
        }

        var openAiResponse = JsonSerializer.Deserialize<OpenAiImagesResponse>(
        raw,
        new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
        ?? throw new InvalidOperationException("Failed to parse OpenAI response.");

        var firstImage = openAiResponse.Data.FirstOrDefault()
            ?? throw new InvalidOperationException("OpenAI returned no image data.");

        if (string.IsNullOrWhiteSpace(firstImage.B64Json))
            throw new InvalidOperationException("OpenAI response did not include base64 image data.");

        var bytes = Convert.FromBase64String(firstImage.B64Json);

        var fileId = Guid.NewGuid().ToString("N");
        var fileName = $"{fileId}.png";
        var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "generated");
        var stopwatch = Stopwatch.StartNew();

        Directory.CreateDirectory(folder);

        var fullPath = Path.Combine(folder, fileName);
        await File.WriteAllBytesAsync(fullPath, bytes, ct);

        history.Add(new GenerationRecord(
        Id: fileId,
        Prompt: request.Prompt,
        Provider: "OpenAI",
        Model: request.Model ?? "gpt-image-2",
        GenerationTimeMs: stopwatch.ElapsedMilliseconds,
        EstimatedCost: 0.04m,
        ImageUrl: $"https://localhost:7210/generated/{fileName}",
        CreatedAt: DateTime.UtcNow
        ));

        return new GenerateImageResponse(
            ImageId: fileId,
            Provider: "OpenAI",
            Model: request.Model ?? "gpt-image-2",
            Prompt: request.Prompt,
            FileName: fileName,
            PublicUrl: $"https://localhost:7210/generated/{fileName}"
        );
    }

    public async Task<EditImageResponse> EditImageAsync(EditImageRequest request, CancellationToken ct)
    {
        var model = request.Model ?? "gpt-image-2";
        var stopwatch = Stopwatch.StartNew();

        using var form = new MultipartFormDataContent();

        var imageContent = new ByteArrayContent(request.ImageBytes);
        imageContent.Headers.ContentType = new MediaTypeHeaderValue(request.ContentType);
        form.Add(imageContent, "image", request.OriginalFileName);
        form.Add(new StringContent(request.Prompt), "prompt");
        form.Add(new StringContent(model), "model");
        form.Add(new StringContent("1"), "n");

        if (!string.IsNullOrWhiteSpace(request.Size))
            form.Add(new StringContent(request.Size), "size");
        if (!string.IsNullOrWhiteSpace(request.Quality))
            form.Add(new StringContent(request.Quality), "quality");

        using var response = await httpClient.PostAsync("images/edits", form, ct);
        var raw = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                $"OpenAI edit error: {(int)response.StatusCode} {response.ReasonPhrase}\n{raw}");
        }

        var openAiResponse = JsonSerializer.Deserialize<OpenAiImagesResponse>(
            raw,
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
            ?? throw new InvalidOperationException("Failed to parse OpenAI edit response.");

        var firstImage = openAiResponse.Data.FirstOrDefault()
            ?? throw new InvalidOperationException("OpenAI returned no image data.");

        if (string.IsNullOrWhiteSpace(firstImage.B64Json))
            throw new InvalidOperationException("OpenAI edit response did not include base64 image data.");

        var bytes = Convert.FromBase64String(firstImage.B64Json);

        var fileId = Guid.NewGuid().ToString("N");
        var fileName = $"{fileId}.png";
        var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "generated");
        Directory.CreateDirectory(folder);
        await File.WriteAllBytesAsync(Path.Combine(folder, fileName), bytes, ct);

        stopwatch.Stop();
        var publicUrl = $"/generated/{fileName}";

        history.Add(new GenerationRecord(
            Id: fileId,
            Prompt: request.Prompt,
            Provider: "OpenAI",
            Model: model,
            GenerationTimeMs: stopwatch.ElapsedMilliseconds,
            EstimatedCost: 0.04m,
            ImageUrl: publicUrl,
            CreatedAt: DateTime.UtcNow,
            Type: "edit",
            OriginalImageUrl: request.OriginalImageUrl));

        return new EditImageResponse(
            ImageId: fileId,
            Provider: "OpenAI",
            Model: model,
            Prompt: request.Prompt,
            OriginalFileName: request.OriginalFileName,
            OriginalImageUrl: request.OriginalImageUrl,
            GeneratedFileName: fileName,
            PublicUrl: publicUrl,
            GenerationTimeMs: stopwatch.ElapsedMilliseconds);
    }
}