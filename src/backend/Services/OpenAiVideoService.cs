using System.Diagnostics;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// OpenAI (Sora) video generation. The OpenAI video API is job-based:
///   1. POST /v1/videos            -> creates a job (status: queued)
///   2. GET  /v1/videos/{id}       -> poll until status == completed | failed
///   3. GET  /v1/videos/{id}/content -> download the rendered MP4
/// The result is saved locally to wwwroot/generated/videos/{guid}.mp4.
///
/// Both text-to-video (generate) and the prompt-driven "edit" flow share the same
/// job loop via <see cref="RunVideoJobAsync"/>.
/// </summary>
public sealed class OpenAiVideoService : IVideoGenerationService
{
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

    public async Task<GenerateVideoResponse> GenerateVideoAsync(GenerateVideoRequest request, CancellationToken ct)
    {
        var model = ResolveModel(request.Model);
        var size = SizeForAspect(request.AspectRatio);
        var seconds = SnapDuration(request.DurationSeconds);

        logger.LogInformation(
            "Video generation start: model={Model} aspect={Aspect} size={Size} seconds={Seconds} quality={Quality} promptLength={Length}",
            model, request.AspectRatio, size, seconds, request.Quality, request.Prompt?.Length ?? 0);

        var createPayload = new
        {
            model,
            prompt = request.Prompt,
            seconds = seconds.ToString(),
            size,
        };

        var (id, fileName, publicUrl, _) = await RunVideoJobAsync(createPayload, "generate", ct);

        return new GenerateVideoResponse(
            Id: id,
            Prompt: request.Prompt ?? string.Empty,
            Model: model,
            FileName: fileName,
            PublicUrl: publicUrl,
            DurationSeconds: seconds,
            Status: "Completed",
            CreatedAt: DateTime.UtcNow,
            AspectRatio: request.AspectRatio);
    }

    /// <summary>
    /// Video-to-video edit. NOTE: the Sora /v1/videos API cannot ingest an uploaded
    /// video's pixels (its <c>input_reference</c> is image-only, and remix only works on
    /// Sora-generated clips). So we generate a fresh clip guided by the edit prompt at the
    /// source's (or the requested) aspect ratio. The uploaded source is stored + referenced
    /// for provenance. Swap in a real video-to-video call here once the API supports it.
    /// </summary>
    public async Task<VideoEditResult> EditVideoAsync(EditVideoRequest request, CancellationToken ct)
    {
        var model = ResolveModel(request.Model);
        var effectiveAspect = request.RequestedAspectRatio
            ?? (request.DetectedAspectRatio is null or "unknown" ? null : request.DetectedAspectRatio);
        var size = SizeForAspect(effectiveAspect);
        var seconds = SnapDuration(request.DurationSeconds);

        logger.LogInformation(
            "Video edit start: sourceFile={Source} requestedAspect={Requested} detectedAspect={Detected} effectiveAspect={Effective} size={Size} seconds={Seconds} sourceBytes={Bytes}",
            request.OriginalFileName, request.RequestedAspectRatio, request.DetectedAspectRatio,
            effectiveAspect, size, seconds, request.VideoBytes.Length);

        var createPayload = new
        {
            model,
            prompt = request.Prompt,
            seconds = seconds.ToString(),
            size,
        };

        var (id, fileName, publicUrl, elapsedMs) = await RunVideoJobAsync(createPayload, "edit", ct);

        return new VideoEditResult(
            Id: id,
            Model: model,
            FileName: fileName,
            PublicUrl: publicUrl,
            EffectiveAspect: effectiveAspect,
            DurationSeconds: seconds,
            GenerationTimeMs: elapsedMs);
    }

    /// <summary>
    /// Shared job runner: create -> poll to completion -> download -> save MP4.
    /// Returns the new local file id, name, public URL and elapsed time.
    /// </summary>
    private async Task<(Guid Id, string FileName, string PublicUrl, long ElapsedMs)> RunVideoJobAsync(
        object createPayload, string context, CancellationToken ct)
    {
        var sw = Stopwatch.StartNew();

        // 1. Create the job.
        using var createContent = new StringContent(
            JsonSerializer.Serialize(createPayload), Encoding.UTF8, "application/json");

        using var createResponse = await httpClient.PostAsync("videos", createContent, ct);
        var createRaw = await createResponse.Content.ReadAsStringAsync(ct);

        if (!createResponse.IsSuccessStatusCode)
        {
            logger.LogError("Video job creation failed ({Context}): {Status} {Reason}\n{Body}",
                context, (int)createResponse.StatusCode, createResponse.ReasonPhrase, createRaw);
            throw new InvalidOperationException(
                $"OpenAI video create error: {(int)createResponse.StatusCode} {createResponse.ReasonPhrase}\n{createRaw}");
        }

        var (jobId, status, _, _) = ParseVideoJob(createRaw);
        if (string.IsNullOrWhiteSpace(jobId))
            throw new InvalidOperationException($"OpenAI video response did not include a job id.\n{createRaw}");

        logger.LogInformation("Video job created ({Context}): jobId={JobId} status={Status}", context, jobId, status);

        // 2. Poll until terminal.
        while (!IsTerminal(status))
        {
            if (sw.Elapsed > MaxWait)
            {
                logger.LogError("Video job {JobId} timed out after {Elapsed}s (last status={Status})",
                    jobId, (int)sw.Elapsed.TotalSeconds, status);
                throw new TimeoutException($"Video generation timed out after {MaxWait.TotalMinutes} minutes.");
            }

            await Task.Delay(PollInterval, ct);

            using var pollResponse = await httpClient.GetAsync($"videos/{jobId}", ct);
            var pollRaw = await pollResponse.Content.ReadAsStringAsync(ct);

            if (!pollResponse.IsSuccessStatusCode)
            {
                logger.LogError("Video job poll failed: {Status} {Reason}\n{Body}",
                    (int)pollResponse.StatusCode, pollResponse.ReasonPhrase, pollRaw);
                throw new InvalidOperationException(
                    $"OpenAI video poll error: {(int)pollResponse.StatusCode} {pollResponse.ReasonPhrase}\n{pollRaw}");
            }

            string? error;
            int progress;
            (_, status, progress, error) = ParseVideoJob(pollRaw);
            logger.LogInformation("Video job {JobId} polling: status={Status} progress={Progress}% elapsed={Elapsed}s",
                jobId, status, progress, (int)sw.Elapsed.TotalSeconds);

            if (string.Equals(status, "failed", StringComparison.OrdinalIgnoreCase))
            {
                logger.LogError("Video job {JobId} failed: {Error}\n{Body}", jobId, error, pollRaw);
                throw new InvalidOperationException($"OpenAI video generation failed: {error ?? "unknown error"}");
            }
        }

        // 3. Download the rendered MP4.
        using var contentResponse = await httpClient.GetAsync($"videos/{jobId}/content", ct);
        if (!contentResponse.IsSuccessStatusCode)
        {
            var body = await contentResponse.Content.ReadAsStringAsync(ct);
            logger.LogError("Video content download failed: {Status} {Reason}\n{Body}",
                (int)contentResponse.StatusCode, contentResponse.ReasonPhrase, body);
            throw new InvalidOperationException(
                $"OpenAI video download error: {(int)contentResponse.StatusCode} {contentResponse.ReasonPhrase}\n{body}");
        }

        var bytes = await contentResponse.Content.ReadAsByteArrayAsync(ct);

        // 4. Save locally to wwwroot/generated/videos/{guid}.mp4.
        var id = Guid.NewGuid();
        var fileName = $"{id:N}.mp4";
        var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "generated", "videos");
        Directory.CreateDirectory(folder);
        await File.WriteAllBytesAsync(Path.Combine(folder, fileName), bytes, ct);

        sw.Stop();
        logger.LogInformation(
            "Video job completed ({Context}): jobId={JobId} file={FileName} bytes={Bytes} generationTimeMs={Elapsed}",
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

    /// <summary>Maps the prototype "sora" alias to a real OpenAI model id; passes others through.</summary>
    private static string ResolveModel(string? model) =>
        string.IsNullOrWhiteSpace(model) || model.Equals("sora", StringComparison.OrdinalIgnoreCase)
            ? "sora-2"
            : model;

    /// <summary>Sora renders landscape or portrait HD. Map the requested aspect ratio to a supported size.</summary>
    private static string SizeForAspect(string? aspect) => aspect switch
    {
        "9:16" => "720x1280",
        "1:1" => "1280x720", // Sora has no square output — fall back to landscape
        _ => "1280x720",      // 16:9 / unknown
    };

    /// <summary>Sora accepts discrete durations; snap the request to the nearest supported value.</summary>
    private static int SnapDuration(int seconds)
    {
        int[] supported = [4, 8, 12];
        return supported.MinBy(s => Math.Abs(s - seconds));
    }
}
