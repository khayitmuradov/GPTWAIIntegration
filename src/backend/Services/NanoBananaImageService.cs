using System.Diagnostics;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Real NanoBanana (Gemini image) provider. Uses the generateContent endpoint:
/// text-to-image for generation and image+text for editing. Generated images are
/// returned inline as base64 and saved to wwwroot/generated, mirroring the OpenAI flow.
/// </summary>
public sealed class NanoBananaImageService : IImageGenerationService
{
    private const string ProviderName = "NanoBanana";
    private const string Bucket = "images";

    private readonly HttpClient httpClient;
    private readonly SupabaseStorageService storage;
    private readonly string model;

    public NanoBananaImageService(HttpClient httpClient, SupabaseStorageService storage, IConfiguration config)
    {
        this.httpClient = httpClient;
        this.storage = storage;
        this.model = config["NanoBanana:Model"] ?? "gemini-2.5-flash-image";
    }

    public async Task<GenerateImageResponse> GenerateImageAsync(GenerateImageRequest request, CancellationToken ct)
    {
        var payload = new
        {
            contents = new[]
            {
                new { parts = new object[] { new { text = request.Prompt } } },
            },
            generationConfig = new
            {
                responseModalities = new[] { "TEXT", "IMAGE" },
                imageConfig = new { aspectRatio = AspectRatioFor(request.Size) },
            },
        };

        var (bytes, ext) = await CallGenerateContentAsync(payload, ct);
        var (fileName, publicUrl) = await SaveImageAsync(bytes, ext, ct);

        return new GenerateImageResponse(
            ImageId: Path.GetFileNameWithoutExtension(fileName),
            Provider: ProviderName,
            Model: model,
            Prompt: request.Prompt,
            FileName: fileName,
            PublicUrl: publicUrl);
    }

    public async Task<EditImageResponse> EditImageAsync(EditImageRequest request, CancellationToken ct)
    {
        var stopwatch = Stopwatch.StartNew();

        var payload = new
        {
            contents = new[]
            {
                new
                {
                    parts = new object[]
                    {
                        new
                        {
                            inlineData = new
                            {
                                mimeType = request.ContentType,
                                data = Convert.ToBase64String(request.ImageBytes),
                            },
                        },
                        new { text = request.Prompt },
                    },
                },
            },
            generationConfig = new
            {
                responseModalities = new[] { "TEXT", "IMAGE" },
                imageConfig = new { aspectRatio = AspectRatioFor(request.Size) },
            },
        };

        var (bytes, ext) = await CallGenerateContentAsync(payload, ct);
        var (fileName, publicUrl) = await SaveImageAsync(bytes, ext, ct);
        stopwatch.Stop();

        return new EditImageResponse(
            ImageId: Path.GetFileNameWithoutExtension(fileName),
            Provider: ProviderName,
            Model: model,
            Prompt: request.Prompt,
            OriginalFileName: request.OriginalFileName,
            OriginalImageUrl: request.OriginalImageUrl,
            GeneratedFileName: fileName,
            PublicUrl: publicUrl,
            GenerationTimeMs: stopwatch.ElapsedMilliseconds);
    }

    /// <summary>POST to {model}:generateContent and extract the first inline image.</summary>
    private async Task<(byte[] Bytes, string Ext)> CallGenerateContentAsync(object payload, CancellationToken ct)
    {
        using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
        using var response = await httpClient.PostAsync($"models/{model}:generateContent", content, ct);
        var raw = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException(
                $"NanoBanana error: {(int)response.StatusCode} {response.ReasonPhrase}\n{raw}");
        }

        using var doc = JsonDocument.Parse(raw);
        var root = doc.RootElement;

        if (!root.TryGetProperty("candidates", out var candidates) || candidates.GetArrayLength() == 0)
        {
            throw new InvalidOperationException($"NanoBanana returned no candidates.\n{raw}");
        }

        if (!candidates[0].TryGetProperty("content", out var contentEl)
            || !contentEl.TryGetProperty("parts", out var parts))
        {
            throw new InvalidOperationException($"NanoBanana response had no content parts.\n{raw}");
        }

        foreach (var part in parts.EnumerateArray())
        {
            if (part.TryGetProperty("inlineData", out var inline)
                && inline.TryGetProperty("data", out var dataEl))
            {
                var base64 = dataEl.GetString();
                if (string.IsNullOrWhiteSpace(base64))
                    continue;

                var mime = inline.TryGetProperty("mimeType", out var mimeEl) ? mimeEl.GetString() : "image/png";
                return (Convert.FromBase64String(base64), ExtensionFor(mime));
            }
        }

        throw new InvalidOperationException($"NanoBanana response contained no image.\n{raw}");
    }

    private async Task<(string FileName, string PublicUrl)> SaveImageAsync(byte[] bytes, string ext, CancellationToken ct)
    {
        var publicUrl = await storage.UploadBytesAsync(bytes, ext, ContentTypeFor(ext), Bucket);
        return (publicUrl.Split('/').Last(), publicUrl);
    }

    private static string ContentTypeFor(string ext) => ext switch
    {
        ".jpg" => "image/jpeg",
        ".webp" => "image/webp",
        _ => "image/png",
    };

    private static string ExtensionFor(string? mimeType) => mimeType switch
    {
        "image/jpeg" => ".jpg",
        "image/webp" => ".webp",
        _ => ".png",
    };

    // Supported Gemini aspect ratios (label, width/height value).
    private static readonly (string Ratio, double Value)[] SupportedRatios =
    {
        ("1:1", 1.0), ("5:4", 1.25), ("4:3", 1.3333), ("3:2", 1.5), ("16:9", 1.7778), ("21:9", 2.3333),
        ("4:5", 0.8), ("3:4", 0.75), ("2:3", 0.6667), ("9:16", 0.5625),
    };

    /// <summary>Map a requested "WxH" size to the nearest aspect ratio Gemini supports.</summary>
    private static string AspectRatioFor(string? size)
    {
        var target = 1.0;
        if (!string.IsNullOrWhiteSpace(size))
        {
            var parts = size.Split('x');
            if (parts.Length == 2
                && double.TryParse(parts[0], System.Globalization.CultureInfo.InvariantCulture, out var w)
                && double.TryParse(parts[1], System.Globalization.CultureInfo.InvariantCulture, out var h)
                && h > 0)
            {
                target = w / h;
            }
        }

        var best = SupportedRatios[0];
        foreach (var candidate in SupportedRatios)
        {
            if (Math.Abs(candidate.Value - target) < Math.Abs(best.Value - target))
            {
                best = candidate;
            }
        }
        return best.Ratio;
    }
}
