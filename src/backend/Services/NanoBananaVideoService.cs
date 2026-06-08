using System.Diagnostics;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// NanoBanana (Google Veo via the Gemini API) video provider. Veo generation is a
/// long-running operation:
///   1. POST models/{model}:predictLongRunning -> returns an operation name
///   2. GET  {operationName}                   -> poll until done == true
///   3. download the produced video (file uri) or decode inline base64 -> save MP4
/// Mirrors OpenAiVideoService. The exact Veo request/response shape can vary by model —
/// raw bodies are logged on any failure so the contract can be verified during testing.
/// </summary>
public sealed class NanoBananaVideoService : IVideoGenerationService
{
    private const VideoProvider Provider = VideoProvider.NanoBanana;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(8);
    private static readonly TimeSpan MaxWait = TimeSpan.FromMinutes(10);

    private readonly HttpClient httpClient;
    private readonly IWebHostEnvironment env;
    private readonly ILogger<NanoBananaVideoService> logger;
    private readonly string model;

    public NanoBananaVideoService(
        HttpClient httpClient,
        IWebHostEnvironment env,
        IConfiguration config,
        ILogger<NanoBananaVideoService> logger)
    {
        this.httpClient = httpClient;
        this.env = env;
        this.logger = logger;
        this.model = config["NanoBanana:VideoModel"] ?? "veo-3.0-generate-001";
    }

    public async Task<VideoResult> GenerateVideoAsync(GenerateVideoRequest request, CancellationToken ct)
    {
        // Veo takes an aspect ratio, not a pixel size — derive it from the requested size.
        var size = VideoSizes.Snap(request.Size);
        var aspect = VideoSizes.AspectFor(size);

        logger.LogInformation(
            "[NanoBanana] Video generation start: model={Model} requestedSize={Requested} size={Size} aspect={Aspect} seconds={Seconds} quality={Quality} promptLength={Length}",
            model, request.Size, size, aspect, request.DurationSeconds, request.Quality, request.Prompt?.Length ?? 0);

        var (id, fileName, publicUrl, elapsedMs) =
            await RunVeoJobAsync(request.Prompt ?? string.Empty, aspect, request.DurationSeconds, "generate", ct);

        return new VideoResult(
            Id: id,
            Provider: Provider,
            Model: model,
            Prompt: request.Prompt ?? string.Empty,
            FileName: fileName,
            PublicUrl: publicUrl,
            DurationSeconds: request.DurationSeconds,
            Size: size,
            AspectRatio: aspect,
            GenerationTimeMs: elapsedMs,
            EstimatedCost: CostFor(request.DurationSeconds),
            Status: "Completed",
            CreatedAt: DateTime.UtcNow);
    }

    /// <summary>
    /// Video-to-video edit. Like Sora, Veo can't ingest an uploaded video's pixels via this
    /// endpoint, so we generate a fresh clip from the edit prompt at the source's (or requested)
    /// aspect ratio. The source stays in memory for ratio detection.
    /// </summary>
    public async Task<VideoResult> EditVideoAsync(EditVideoRequest request, CancellationToken ct)
    {
        // Requested output size, or — when preserving — a 720p size matching the detected source ratio.
        var size = request.Size is { Length: > 0 }
            ? VideoSizes.Snap(request.Size)
            : VideoSizes.SizeForAspect(request.DetectedAspectRatio);
        var aspect = VideoSizes.AspectFor(size);

        logger.LogInformation(
            "[NanoBanana] Video edit start: sourceFile={Source} requestedSize={Requested} detectedAspect={Detected} size={Size} aspect={Aspect} seconds={Seconds} sourceBytes={Bytes}",
            request.OriginalFileName, request.Size, request.DetectedAspectRatio, size, aspect, request.DurationSeconds, request.VideoBytes.Length);

        var (id, fileName, publicUrl, elapsedMs) =
            await RunVeoJobAsync(request.Prompt, aspect, request.DurationSeconds, "edit", ct);

        return new VideoResult(
            Id: id,
            Provider: Provider,
            Model: model,
            Prompt: request.Prompt,
            FileName: fileName,
            PublicUrl: publicUrl,
            DurationSeconds: request.DurationSeconds,
            Size: size,
            AspectRatio: aspect,
            GenerationTimeMs: elapsedMs,
            EstimatedCost: CostFor(request.DurationSeconds),
            Status: "Completed",
            CreatedAt: DateTime.UtcNow);
    }

    /// <summary>Start a Veo operation, poll to completion, fetch the video, save MP4.</summary>
    private async Task<(Guid Id, string FileName, string PublicUrl, long ElapsedMs)> RunVeoJobAsync(
        string prompt, string? aspectRatio, int seconds, string context, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();

        // 1. Start the long-running generation operation.
        var createPayload = new
        {
            instances = new[] { new { prompt } },
            parameters = new { aspectRatio = aspectRatio ?? "16:9", durationSeconds = seconds },
        };

        using var createContent = new StringContent(
            JsonSerializer.Serialize(createPayload), Encoding.UTF8, "application/json");

        using var createResp = await httpClient.PostAsync($"models/{model}:predictLongRunning", createContent, ct);
        var createRaw = await createResp.Content.ReadAsStringAsync(ct);

        if (!createResp.IsSuccessStatusCode)
        {
            logger.LogError("[NanoBanana] Veo operation start failed ({Context}): {Status} {Reason}\n{Body}",
                context, (int)createResp.StatusCode, createResp.ReasonPhrase, createRaw);
            throw new InvalidOperationException(
                $"NanoBanana video create error: {(int)createResp.StatusCode} {createResp.ReasonPhrase}\n{createRaw}");
        }

        var operationName = ReadString(createRaw, "name");
        if (string.IsNullOrWhiteSpace(operationName))
            throw new InvalidOperationException($"NanoBanana did not return an operation name.\n{createRaw}");

        logger.LogInformation("[NanoBanana] Veo operation started ({Context}): {Operation}", context, operationName);

        // 2. Poll the operation until done.
        string? videoUri = null;
        string? base64 = null;
        string doneRaw = string.Empty;
        while (true)
        {
            if (sw.Elapsed > MaxWait)
            {
                logger.LogError("[NanoBanana] Veo operation {Operation} timed out after {Elapsed}s", operationName, (int)sw.Elapsed.TotalSeconds);
                throw new TimeoutException($"Video generation timed out after {MaxWait.TotalMinutes} minutes.");
            }

            await Task.Delay(PollInterval, ct);

            using var pollResp = await httpClient.GetAsync(operationName, ct);
            var pollRaw = await pollResp.Content.ReadAsStringAsync(ct);

            if (!pollResp.IsSuccessStatusCode)
            {
                logger.LogError("[NanoBanana] Veo poll failed: {Status} {Reason}\n{Body}",
                    (int)pollResp.StatusCode, pollResp.ReasonPhrase, pollRaw);
                throw new InvalidOperationException(
                    $"NanoBanana video poll error: {(int)pollResp.StatusCode} {pollResp.ReasonPhrase}\n{pollRaw}");
            }

            using var doc = JsonDocument.Parse(pollRaw);
            var root = doc.RootElement;
            var done = root.TryGetProperty("done", out var doneEl) && doneEl.ValueKind == JsonValueKind.True;

            logger.LogInformation("[NanoBanana] Veo operation {Operation} polling: done={Done} elapsed={Elapsed}s",
                operationName, done, (int)sw.Elapsed.TotalSeconds);

            if (root.TryGetProperty("error", out var errEl) && errEl.ValueKind == JsonValueKind.Object)
            {
                var message = errEl.TryGetProperty("message", out var msgEl) ? msgEl.GetString() : "unknown error";
                logger.LogError("[NanoBanana] Veo operation {Operation} failed: {Error}\n{Body}", operationName, message, pollRaw);
                throw new InvalidOperationException($"NanoBanana video generation failed: {message}");
            }

            if (done)
            {
                doneRaw = pollRaw;
                (videoUri, base64) = ExtractVideo(root, pollRaw);
                break;
            }
        }

        // 3. Obtain the video bytes — either download the returned file uri or decode inline base64.
        byte[] bytes;
        if (!string.IsNullOrWhiteSpace(videoUri))
        {
            using var dl = await httpClient.GetAsync(videoUri, ct);
            if (!dl.IsSuccessStatusCode)
            {
                var body = await dl.Content.ReadAsStringAsync(ct);
                logger.LogError("[NanoBanana] Veo video download failed: {Status} {Reason}\n{Body}",
                    (int)dl.StatusCode, dl.ReasonPhrase, body);
                throw new InvalidOperationException(
                    $"NanoBanana video download error: {(int)dl.StatusCode} {dl.ReasonPhrase}");
            }
            bytes = await dl.Content.ReadAsByteArrayAsync(ct);
        }
        else if (!string.IsNullOrWhiteSpace(base64))
        {
            bytes = Convert.FromBase64String(base64);
        }
        else
        {
            var reason = DescribeMissingVideo(doneRaw);
            logger.LogError("[NanoBanana] Veo completed without a video ({Context}): {Reason}\n{Body}", context, reason, doneRaw);
            throw new InvalidOperationException($"NanoBanana Veo returned no video. {reason}");
        }

        // 4. Save the MP4 locally.
        var id = Guid.NewGuid();
        var fileName = $"{id:N}.mp4";
        var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "generated", "videos");
        Directory.CreateDirectory(folder);
        await File.WriteAllBytesAsync(Path.Combine(folder, fileName), bytes, ct);

        sw.Stop();
        logger.LogInformation(
            "[NanoBanana] Veo job completed ({Context}): operation={Operation} file={FileName} bytes={Bytes} generationTimeMs={Elapsed}",
            context, operationName, fileName, bytes.Length, sw.ElapsedMilliseconds);

        return (id, fileName, $"/generated/videos/{fileName}", sw.ElapsedMilliseconds);
    }

    /// <summary>
    /// Best-effort extraction of the generated video from a completed Veo operation.
    /// Tries the common shapes: response.generateVideoResponse.generatedSamples[].video.uri,
    /// response.generatedSamples[].video.uri, and inline bytesBase64Encoded.
    /// </summary>
    private (string? Uri, string? Base64) ExtractVideo(JsonElement root, string raw)
    {
        if (!root.TryGetProperty("response", out var response))
        {
            logger.LogWarning("[NanoBanana] Veo done but had no 'response' field.\n{Body}", raw);
            return (null, null);
        }

        // Drill into the first "generatedSamples" array we can find.
        JsonElement samples = default;
        var hasSamples =
            (response.TryGetProperty("generateVideoResponse", out var gvr) && gvr.TryGetProperty("generatedSamples", out samples))
            || response.TryGetProperty("generatedSamples", out samples);

        if (hasSamples && samples.ValueKind == JsonValueKind.Array && samples.GetArrayLength() > 0)
        {
            var first = samples[0];
            if (first.TryGetProperty("video", out var video))
            {
                if (video.TryGetProperty("uri", out var uriEl) && uriEl.ValueKind == JsonValueKind.String)
                    return (uriEl.GetString(), null);
                if (video.TryGetProperty("bytesBase64Encoded", out var b64El) && b64El.ValueKind == JsonValueKind.String)
                    return (null, b64El.GetString());
            }
        }

        // Fallback: predictions[].bytesBase64Encoded.
        if (response.TryGetProperty("predictions", out var preds)
            && preds.ValueKind == JsonValueKind.Array && preds.GetArrayLength() > 0
            && preds[0].TryGetProperty("bytesBase64Encoded", out var pb64) && pb64.ValueKind == JsonValueKind.String)
        {
            return (null, pb64.GetString());
        }

        logger.LogWarning("[NanoBanana] Veo response shape not recognized — verify the contract.\n{Body}", raw);
        return (null, null);
    }

    /// <summary>
    /// Explain why a completed Veo operation has no video — most often RAI/safety filtering
    /// (e.g. people-heavy prompts), which returns a done operation with filtered samples and
    /// no media. Falls back to a raw-response snippet for unrecognized shapes.
    /// </summary>
    private static string DescribeMissingVideo(string raw)
    {
        try
        {
            using var doc = JsonDocument.Parse(raw);
            var node = doc.RootElement;
            if (node.TryGetProperty("response", out var resp))
            {
                node = resp.TryGetProperty("generateVideoResponse", out var gvr) ? gvr : resp;

                if (node.TryGetProperty("raiMediaFilteredReasons", out var reasons)
                    && reasons.ValueKind == JsonValueKind.Array && reasons.GetArrayLength() > 0)
                {
                    var list = string.Join("; ", reasons.EnumerateArray().Select(r => r.GetString()));
                    return $"Veo filtered the output (safety): {list}";
                }

                if (node.TryGetProperty("raiMediaFilteredCount", out var count)
                    && count.ValueKind == JsonValueKind.Number && count.GetInt32() > 0)
                {
                    return $"Veo filtered all {count.GetInt32()} sample(s) for safety (no reason returned). Try a different prompt.";
                }
            }
        }
        catch
        {
            // fall through to raw snippet
        }

        var snippet = raw.Length > 600 ? raw[..600] + "…" : raw;
        return $"Unrecognized response shape: {snippet}";
    }

    private static string? ReadString(string raw, string property)
    {
        using var doc = JsonDocument.Parse(raw);
        return doc.RootElement.TryGetProperty(property, out var el) && el.ValueKind == JsonValueKind.String
            ? el.GetString()
            : null;
    }

    /// <summary>Rough prototype cost estimate for Veo (~$0.08 per generated second).</summary>
    private static decimal CostFor(int seconds) => 0.08m * seconds;
}
