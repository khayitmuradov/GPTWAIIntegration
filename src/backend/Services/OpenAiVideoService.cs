using System.Diagnostics;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// OpenAI (Sora) text-to-video generation. The OpenAI video API is job-based:
///   1. POST /v1/videos            -> creates a job (status: queued)
///   2. GET  /v1/videos/{id}       -> poll until status == completed | failed
///   3. GET  /v1/videos/{id}/content -> download the rendered MP4
/// The result is saved locally to wwwroot/generated/videos/{guid}.mp4.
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

        var sw = Stopwatch.StartNew();
        logger.LogInformation(
            "Video generation start: model={Model} aspect={Aspect} size={Size} seconds={Seconds} quality={Quality} promptLength={Length}",
            model, request.AspectRatio, size, seconds, request.Quality, request.Prompt?.Length ?? 0);

        // 1. Create the generation job.
        var createPayload = new
        {
            model,
            prompt = request.Prompt,
            seconds = seconds.ToString(),
            size,
        };

        using var createContent = new StringContent(
            JsonSerializer.Serialize(createPayload), Encoding.UTF8, "application/json");

        using var createResponse = await httpClient.PostAsync("videos", createContent, ct);
        var createRaw = await createResponse.Content.ReadAsStringAsync(ct);

        if (!createResponse.IsSuccessStatusCode)
        {
            logger.LogError("Video job creation failed: {Status} {Reason}\n{Body}",
                (int)createResponse.StatusCode, createResponse.ReasonPhrase, createRaw);
            throw new InvalidOperationException(
                $"OpenAI video create error: {(int)createResponse.StatusCode} {createResponse.ReasonPhrase}\n{createRaw}");
        }

        var (jobId, status, _, _) = ParseVideoJob(createRaw);
        if (string.IsNullOrWhiteSpace(jobId))
            throw new InvalidOperationException($"OpenAI video response did not include a job id.\n{createRaw}");

        logger.LogInformation("Video job created: jobId={JobId} status={Status}", jobId, status);

        // 2. Poll until the job reaches a terminal state.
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
            "Video generation completed: jobId={JobId} file={FileName} bytes={Bytes} generationTimeMs={Elapsed}",
            jobId, fileName, bytes.Length, sw.ElapsedMilliseconds);

        return new GenerateVideoResponse(
            Id: id,
            Prompt: request.Prompt ?? string.Empty,
            Model: model,
            FileName: fileName,
            PublicUrl: $"/generated/videos/{fileName}",
            DurationSeconds: seconds,
            Status: "Completed",
            CreatedAt: DateTime.UtcNow,
            AspectRatio: request.AspectRatio);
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
