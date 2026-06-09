using GPTW.Plus.Api.Models;
using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace GPTW.Plus.Api.Services;

public sealed class OpenAiImageService : IImageGenerationService
{
    private const string Bucket = "images";

    private readonly HttpClient httpClient;
    private readonly SupabaseStorageService storage;

    public OpenAiImageService(HttpClient httpClient, SupabaseStorageService storage)
    {
        this.httpClient = httpClient;
        this.storage = storage;
    }

    public async Task<GenerateImageResponse> GenerateImageAsync(GenerateImageRequest request, CancellationToken ct)
    {
        var payload = new
        {
            model = request.Model ?? "gpt-image-2",
            prompt = request.Prompt,
            n = request.N,
            size = NormalizeSize(request.Size),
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

        var publicUrl = await storage.UploadBytesAsync(bytes, ".png", "image/png", Bucket);
        var fileName = publicUrl.Split('/').Last();

        return new GenerateImageResponse(
            ImageId: Path.GetFileNameWithoutExtension(fileName),
            Provider: "OpenAI",
            Model: request.Model ?? "gpt-image-2",
            Prompt: request.Prompt,
            FileName: fileName,
            PublicUrl: publicUrl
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

        var snappedSize = NormalizeSize(request.Size);
        if (!string.IsNullOrWhiteSpace(snappedSize))
            form.Add(new StringContent(snappedSize), "size");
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

        var publicUrl = await storage.UploadBytesAsync(bytes, ".png", "image/png", Bucket);
        var fileName = publicUrl.Split('/').Last();

        stopwatch.Stop();

        return new EditImageResponse(
            ImageId: Path.GetFileNameWithoutExtension(fileName),
            Provider: "OpenAI",
            Model: model,
            Prompt: request.Prompt,
            OriginalFileName: request.OriginalFileName,
            OriginalImageUrl: request.OriginalImageUrl,
            GeneratedFileName: fileName,
            PublicUrl: publicUrl,
            GenerationTimeMs: stopwatch.ElapsedMilliseconds);
    }

    /// <summary>
    /// gpt-image-2 accepts any size whose edges are multiples of 16, ≤ 3840px, with a
    /// long:short ratio ≤ 3:1 and 0.66–8.29 MP. Honor the requested size (snapped to those
    /// rules) so what the caller picks is what gets generated; fall back to 1024x1024 if invalid.
    /// </summary>
    private static string NormalizeSize(string? size)
    {
        if (!string.IsNullOrWhiteSpace(size))
        {
            var parts = size.Split('x');
            if (parts.Length == 2
                && int.TryParse(parts[0], out var w)
                && int.TryParse(parts[1], out var h)
                && w > 0 && h > 0)
            {
                w = Snap16(Math.Clamp(w, 256, 3840));
                h = Snap16(Math.Clamp(h, 256, 3840));
                long pixels = (long)w * h;
                double ratio = (double)Math.Max(w, h) / Math.Min(w, h);
                if (ratio <= 3.0 && pixels >= 655_360 && pixels <= 8_294_400)
                    return $"{w}x{h}";
            }
        }
        return "1024x1024"; // square / unknown / out-of-range
    }

    private static int Snap16(int value) => Math.Max(16, (int)Math.Round(value / 16.0) * 16);
}