using System.Diagnostics;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// OpenAI (Sora) video provider. The OpenAI video API is job-based:
///   1. POST /v1/videos              -> creates a job (status: queued)
///   2. GET  /v1/videos/{id}         -> poll until status == completed | failed
///   3. GET  /v1/videos/{id}/content -> download the rendered MP4
/// The result is saved locally to wwwroot/generated/videos/{guid}.mp4.
/// Generate and edit share the same job loop (<see cref="RunVideoJobAsync"/>).
/// </summary>
public sealed class OpenAiVideoService : IVideoGenerationService
{
    private const VideoProvider Provider = VideoProvider.OpenAI;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan MaxWait = TimeSpan.FromMinutes(10);

    private readonly HttpClient httpClient;
    private readonly IWebHostEnvironment env;
    private readonly ILogger<OpenAiVideoService> logger;

    public OpenAiVideoService(
        HttpClient httpClient,
        IWebHostEnvironment env,
        ILogger<OpenAiVideoService> logger)
    {
        this.httpClient = httpClient;
        this.env = env;
        this.logger = logger;
    }

    public async Task<VideoResult> GenerateVideoAsync(GenerateVideoRequest request, CancellationToken ct)
    {
        var size = VideoSizes.Snap(request.Size);
        var model = ModelFor(request.Model, size);
        var seconds = SnapDuration(request.DurationSeconds);

        logger.LogInformation(
            "[OpenAI] Video generation start: model={Model} requestedSize={Requested} size={Size} seconds={Seconds} quality={Quality} promptLength={Length}",
            model, request.Size, size, seconds, request.Quality, request.Prompt?.Length ?? 0);

        var createPayload = new { model, prompt = request.Prompt, seconds = seconds.ToString(), size };
        var (id, fileName, publicUrl, elapsedMs) = await RunVideoJobAsync(createPayload, "generate", ct);

        return new VideoResult(
            Id: id,
            Provider: Provider,
            Model: model,
            Prompt: request.Prompt ?? string.Empty,
            FileName: fileName,
            PublicUrl: publicUrl,
            DurationSeconds: seconds,
            Size: size,
            AspectRatio: VideoSizes.AspectFor(size),
            GenerationTimeMs: elapsedMs,
            EstimatedCost: CostFor(seconds),
            Status: "Completed",
            CreatedAt: DateTime.UtcNow);
    }

    /// <summary>
    /// Video-to-video edit. NOTE: the Sora /v1/videos API cannot ingest an uploaded video's
    /// pixels (input_reference is image-only). So we generate a fresh clip guided by the edit
    /// prompt at the source's (or requested) aspect ratio. The uploaded source stays in memory
    /// for ratio detection. Swap in a real video-to-video call here when the API supports it.
    /// </summary>
    public async Task<VideoResult> EditVideoAsync(EditVideoRequest request, CancellationToken ct)
    {
        // Requested output size, or — when preserving — derive a 720p size from the detected source ratio.
        var size = request.Size is { Length: > 0 }
            ? VideoSizes.Snap(request.Size)
            : VideoSizes.SizeForAspect(request.DetectedAspectRatio);
        var model = ModelFor(request.Model, size);
        var seconds = SnapDuration(request.DurationSeconds);

        logger.LogInformation(
            "[OpenAI] Video edit start: sourceFile={Source} requestedSize={Requested} detectedAspect={Detected} size={Size} seconds={Seconds} sourceBytes={Bytes}",
            request.OriginalFileName, request.Size, request.DetectedAspectRatio, size, seconds, request.VideoBytes.Length);

        var createPayload = new { model, prompt = request.Prompt, seconds = seconds.ToString(), size };
        var (id, fileName, publicUrl, elapsedMs) = await RunVideoJobAsync(createPayload, "edit", ct);

        return new VideoResult(
            Id: id,
            Provider: Provider,
            Model: model,
            Prompt: request.Prompt,
            FileName: fileName,
            PublicUrl: publicUrl,
            DurationSeconds: seconds,
            Size: size,
            AspectRatio: VideoSizes.AspectFor(size),
            GenerationTimeMs: elapsedMs,
            EstimatedCost: CostFor(seconds),
            Status: "Completed",
            CreatedAt: DateTime.UtcNow);
    }

    /// <summary>Shared job runner: create -> poll to completion -> download -> save MP4.</summary>
    private async Task<(Guid Id, string FileName, string PublicUrl, long ElapsedMs)> RunVideoJobAsync(
        object createPayload, string context, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();

        using var createContent = new StringContent(
            JsonSerializer.Serialize(createPayload), Encoding.UTF8, "application/json");

        using var createResponse = await httpClient.PostAsync("videos", createContent, ct);
        var createRaw = await createResponse.Content.ReadAsStringAsync(ct);

        if (!createResponse.IsSuccessStatusCode)
        {
            logger.LogError("[OpenAI] Video job creation failed ({Context}): {Status} {Reason}\n{Body}",
                context, (int)createResponse.StatusCode, createResponse.ReasonPhrase, createRaw);
            throw new InvalidOperationException(
                $"OpenAI video create error: {(int)createResponse.StatusCode} {createResponse.ReasonPhrase}\n{createRaw}");
        }

        var (jobId, status, _, _) = ParseVideoJob(createRaw);
        if (string.IsNullOrWhiteSpace(jobId))
            throw new InvalidOperationException($"OpenAI video response did not include a job id.\n{createRaw}");

        logger.LogInformation("[OpenAI] Video job created ({Context}): jobId={JobId} status={Status}", context, jobId, status);

        while (!IsTerminal(status))
        {
            if (sw.Elapsed > MaxWait)
            {
                logger.LogError("[OpenAI] Video job {JobId} timed out after {Elapsed}s (last status={Status})",
                    jobId, (int)sw.Elapsed.TotalSeconds, status);
                throw new TimeoutException($"Video generation timed out after {MaxWait.TotalMinutes} minutes.");
            }

            await Task.Delay(PollInterval, ct);

            using var pollResponse = await httpClient.GetAsync($"videos/{jobId}", ct);
            var pollRaw = await pollResponse.Content.ReadAsStringAsync(ct);

            if (!pollResponse.IsSuccessStatusCode)
            {
                logger.LogError("[OpenAI] Video job poll failed: {Status} {Reason}\n{Body}",
                    (int)pollResponse.StatusCode, pollResponse.ReasonPhrase, pollRaw);
                throw new InvalidOperationException(
                    $"OpenAI video poll error: {(int)pollResponse.StatusCode} {pollResponse.ReasonPhrase}\n{pollRaw}");
            }

            string? error;
            int progress;
            (_, status, progress, error) = ParseVideoJob(pollRaw);
            logger.LogInformation("[OpenAI] Video job {JobId} polling: status={Status} progress={Progress}% elapsed={Elapsed}s",
                jobId, status, progress, (int)sw.Elapsed.TotalSeconds);

            if (string.Equals(status, "failed", StringComparison.OrdinalIgnoreCase))
            {
                logger.LogError("[OpenAI] Video job {JobId} failed: {Error}\n{Body}", jobId, error, pollRaw);
                throw new InvalidOperationException($"OpenAI video generation failed: {error ?? "unknown error"}");
            }
        }

        using var contentResponse = await httpClient.GetAsync($"videos/{jobId}/content", ct);
        if (!contentResponse.IsSuccessStatusCode)
        {
            var body = await contentResponse.Content.ReadAsStringAsync(ct);
            logger.LogError("[OpenAI] Video content download failed: {Status} {Reason}\n{Body}",
                (int)contentResponse.StatusCode, contentResponse.ReasonPhrase, body);
            throw new InvalidOperationException(
                $"OpenAI video download error: {(int)contentResponse.StatusCode} {contentResponse.ReasonPhrase}\n{body}");
        }

        var bytes = await contentResponse.Content.ReadAsByteArrayAsync(ct);

        var id = Guid.NewGuid();
        var fileName = $"{id:N}.mp4";
        var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "generated", "videos");
        Directory.CreateDirectory(folder);
        await File.WriteAllBytesAsync(Path.Combine(folder, fileName), bytes, ct);

        sw.Stop();
        logger.LogInformation(
            "[OpenAI] Video job completed ({Context}): jobId={JobId} file={FileName} bytes={Bytes} generationTimeMs={Elapsed}",
            context, jobId, fileName, bytes.Length, sw.ElapsedMilliseconds);

        return (id, fileName, $"/generated/videos/{fileName}", sw.ElapsedMilliseconds);
    }

    /// <summary>Parses the OpenAI Video job object (id, status, progress, error message).</summary>
    private static (string? Id, string? Status, int Progress, string? Error) ParseVideoJob(string raw)
    {
        using var doc = JsonDocument.Parse(raw);
        var root = doc.RootElement;

        var id = root.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
        var status = root.TryGetProperty("status", out var statusEl) ? statusEl.GetString() : null;

        var progress = 0;
        if (root.TryGetProperty("progress", out var progEl) && progEl.ValueKind == JsonValueKind.Number)
            progress = progEl.GetInt32();

        string? error = null;
        if (root.TryGetProperty("error", out var errEl) && errEl.ValueKind == JsonValueKind.Object
            && errEl.TryGetProperty("message", out var msgEl))
            error = msgEl.GetString();

        return (id, status, progress, error);
    }

    private static bool IsTerminal(string? status) =>
        string.Equals(status, "completed", StringComparison.OrdinalIgnoreCase)
        || string.Equals(status, "failed", StringComparison.OrdinalIgnoreCase);

    /// <summary>Rough prototype cost estimate for Sora (~$0.10 per generated second).</summary>
    private static decimal CostFor(int seconds) => 0.10m * seconds;

    /// <summary>
    /// Resolve the model for a given size: 1080p sizes require sora-2-pro; everything else
    /// uses sora-2 (the "sora" alias / blank also map to sora-2). An explicit *-pro request is honored.
    /// </summary>
    private static string ModelFor(string? requested, string size)
    {
        if (VideoSizes.Is1080p(size))
            return "sora-2-pro";
        return string.IsNullOrWhiteSpace(requested) || requested.Equals("sora", StringComparison.OrdinalIgnoreCase)
            ? "sora-2"
            : requested;
    }

    /// <summary>Sora accepts discrete durations; snap the request to the nearest supported value.</summary>
    private static int SnapDuration(int seconds)
    {
        int[] supported = [4, 8, 12];
        return supported.MinBy(s => Math.Abs(s - seconds));
    }
}
