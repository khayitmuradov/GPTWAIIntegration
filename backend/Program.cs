using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text.Json.Serialization;
using GPTW.Plus.Api.Data;
using GPTW.Plus.Api.Entities;
using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Accept enum names (e.g. "provider": "OpenAI") as documented, as well as numeric values.
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")));

// Supabase Storage replaces local wwwroot file storage for generated media + uploads.
builder.Services.AddScoped<SupabaseStorageService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(
                "http://localhost:4200",
                "https://localhost:4200",
                "https://genuine-puffpuff-bece38.netlify.app")
            .AllowAnyMethod()
            .AllowAnyHeader();
    });
});

builder.Services.AddHttpClient<OpenAiImageService>(client =>
{
    client.BaseAddress = new Uri("https://api.openai.com/v1/");
    client.Timeout = TimeSpan.FromMinutes(15);

    var apiKey = builder.Configuration["OpenAI:ApiKey"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException("OpenAI:ApiKey is not configured in appsettings.json");
    }

    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", apiKey);
});

builder.Services.AddHttpClient<OpenAiImageService>(client =>
{
    client.BaseAddress = new Uri("https://api.openai.com/v1/");
    client.Timeout = TimeSpan.FromMinutes(5);

    var apiKey = builder.Configuration["OpenAI:ApiKey"];

    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException(
            "OpenAI:ApiKey is not configured in appsettings.json");
    }

    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", apiKey);
});
builder.Services.AddHttpClient<NanoBananaImageService>(client =>
{
    var baseUrl = builder.Configuration["NanoBanana:BaseUrl"]
        ?? "https://generativelanguage.googleapis.com/v1beta/";
    if (!baseUrl.EndsWith('/'))
    {
        baseUrl += "/";
    }
    client.BaseAddress = new Uri(baseUrl);
    client.Timeout = TimeSpan.FromMinutes(5);

    var apiKey = builder.Configuration["NanoBanana:ApiKey"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException("NanoBanana:ApiKey is not configured in appsettings.json");
    }

    client.DefaultRequestHeaders.Add("x-goog-api-key", apiKey);
});
builder.Services.AddHttpClient<OpenAiTextService>(client =>
{
    client.BaseAddress = new Uri("https://api.openai.com/v1/");
    client.Timeout = TimeSpan.FromMinutes(2);

    var apiKey = builder.Configuration["OpenAI:ApiKeyText"];

    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException(
            "OpenAI:ApiKey is not configured.");
    }

    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", apiKey);
});

builder.Services.AddHttpClient<OpenAiVideoService>(client =>
{
    client.BaseAddress = new Uri("https://api.openai.com/v1/");
    // Video jobs are slow + we poll inline; allow a generous ceiling.
    client.Timeout = TimeSpan.FromMinutes(15);

    var apiKey = builder.Configuration["OpenAI:ApiKeyVideo"];

    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException(
            "OpenAI:ApiKeyVideo is not configured in appsettings.json");
    }

    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", apiKey);
});

builder.Services.AddHttpClient<NanoBananaVideoService>(client =>
{
    var baseUrl = builder.Configuration["NanoBanana:BaseUrl"]
        ?? "https://generativelanguage.googleapis.com/v1beta/";
    if (!baseUrl.EndsWith('/'))
    {
        baseUrl += "/";
    }
    client.BaseAddress = new Uri(baseUrl);
    // Veo is a long-running operation we poll inline; allow a generous ceiling.
    client.Timeout = TimeSpan.FromMinutes(15);

    var apiKey = builder.Configuration["NanoBanana:ApiKey"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        throw new InvalidOperationException("NanoBanana:ApiKey is not configured in appsettings.json");
    }

    client.DefaultRequestHeaders.Add("x-goog-api-key", apiKey);
});

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors("AllowFrontend");
app.UseStaticFiles();








//-------------------------- Minimum API ---------------------------------------
app.MapPost("/api/images/generate", async (
    GenerateImageRequest request,
    OpenAiImageService openAiService,
    NanoBananaImageService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Prompt))
        return Results.BadRequest("Prompt is required.");

    IImageGenerationService service = request.Provider switch
    {
        ImageProvider.OpenAI => openAiService,
        ImageProvider.NanoBanana => nanoBananaService,
        _ => throw new InvalidOperationException("Unsupported provider")
    };

    var sw = Stopwatch.StartNew();
    var result = await service.GenerateImageAsync(request, ct);
    sw.Stop();

    await SaveImageAsync(db, result, isComparison: false, originalImageUrl: null,
        elapsedMs: sw.ElapsedMilliseconds, size: request.Size, quality: request.Quality, ct: ct);

    return Results.Ok(result);
});

app.MapPost("/api/images/compare", async (
    CompareImagesRequest request,
    OpenAiImageService openAiService,
    NanoBananaImageService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Prompt))
    {
        return Results.BadRequest("Prompt is required.");
    }

    // Run both providers in parallel; a failure in one must not sink the other.
    var openAiTask = TryGenerateAsync(openAiService,
        new GenerateImageRequest(ImageProvider.OpenAI, request.Prompt, request.Size, request.Quality, Model: "gpt-image-2"),
        "OpenAI", "gpt-image-2", ct);

    var nanoBananaTask = TryGenerateAsync(nanoBananaService,
        new GenerateImageRequest(ImageProvider.NanoBanana, request.Prompt, request.Size, request.Quality),
        "NanoBanana", "nanobanana-v1", ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);

    var (openAiResult, openAiMs) = await openAiTask;
    var (nanoBananaResult, nanoBananaMs) = await nanoBananaTask;

    // Persist successful results sequentially (DbContext is not thread-safe).
    if (string.IsNullOrEmpty(openAiResult.Error))
        await SaveImageAsync(db, openAiResult, isComparison: true, originalImageUrl: null,
            elapsedMs: openAiMs, size: request.Size, quality: request.Quality, ct: ct);
    if (string.IsNullOrEmpty(nanoBananaResult.Error))
        await SaveImageAsync(db, nanoBananaResult, isComparison: true, originalImageUrl: null,
            elapsedMs: nanoBananaMs, size: request.Size, quality: request.Quality, ct: ct);

    var response = new CompareImagesResponse(
        Results:
        [
            openAiResult,
            nanoBananaResult
        ]);

    return Results.Ok(response);
});

app.MapPost("/api/images/edit", async (
    IFormFile image,
    [FromForm] string prompt,
    [FromForm] string? provider,
    [FromForm] string? size,
    [FromForm] string? quality,
    OpenAiImageService openAiService,
    NanoBananaImageService nanoBananaService,
    SupabaseStorageService storage,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    var (bytes, originalName, contentType, originalUrl, error) =
        await ReadAndSaveUploadAsync(image, storage, ct);
    if (error is not null)
        return error;

    if (!Enum.TryParse<ImageProvider>(provider, ignoreCase: true, out var providerEnum))
        providerEnum = ImageProvider.OpenAI;

    IImageGenerationService service = providerEnum switch
    {
        ImageProvider.NanoBanana => nanoBananaService,
        _ => openAiService
    };

    var editRequest = new EditImageRequest
    {
        ImageBytes = bytes,
        OriginalFileName = originalName,
        ContentType = contentType,
        OriginalImageUrl = originalUrl,
        Prompt = prompt,
        Size = size,
        Quality = quality
    };

    var result = await service.EditImageAsync(editRequest, ct);

    await SaveEditAsync(db, result, isComparison: false, size, quality, ct);

    return Results.Ok(result);
}).DisableAntiforgery();

app.MapPost("/api/images/edit/compare", async (
    IFormFile image,
    [FromForm] string prompt,
    [FromForm] string? size,
    [FromForm] string? quality,
    OpenAiImageService openAiService,
    NanoBananaImageService nanoBananaService,
    SupabaseStorageService storage,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    var (bytes, originalName, contentType, originalUrl, error) =
        await ReadAndSaveUploadAsync(image, storage, ct);
    if (error is not null)
        return error;

    EditImageRequest BuildRequest() => new()
    {
        ImageBytes = bytes,
        OriginalFileName = originalName,
        ContentType = contentType,
        OriginalImageUrl = originalUrl,
        Prompt = prompt,
        Size = size,
        Quality = quality
    };

    // Run both providers in parallel; a failure in one must not sink the other.
    var openAiTask = TryEditAsync(openAiService, BuildRequest(), "OpenAI", "gpt-image-2", ct);
    var nanoBananaTask = TryEditAsync(nanoBananaService, BuildRequest(), "NanoBanana", "nanobanana-v1", ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);

    var openAiResult = await openAiTask;
    var nanoBananaResult = await nanoBananaTask;

    // Persist successful edits sequentially (DbContext is not thread-safe).
    if (string.IsNullOrEmpty(openAiResult.Error))
        await SaveEditAsync(db, openAiResult, isComparison: true, size, quality, ct);
    if (string.IsNullOrEmpty(nanoBananaResult.Error))
        await SaveEditAsync(db, nanoBananaResult, isComparison: true, size, quality, ct);

    var response = new CompareEditResponse(
        Results:
        [
            openAiResult,
            nanoBananaResult
        ]);

    return Results.Ok(response);
}).DisableAntiforgery();

app.MapPost("/api/text/generate", async (
    GenerateTextRequest request,
    OpenAiTextService textService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Brief))
    {
        return Results.BadRequest("Brief is required.");
    }

    var sw = Stopwatch.StartNew();
    var generatedText =
        await textService.GenerateMarketingTextAsync(
            request.Brief,
            ct);
    sw.Stop();

    db.GeneratedTexts.Add(new GeneratedText
    {
        Prompt = request.Brief,
        GeneratedTextValue = generatedText,
        Provider = "OpenAI",
        Model = "gpt-4.1-mini",
        Status = ContentStatus.Draft,
        GenerationTimeMs = sw.ElapsedMilliseconds,
        EstimatedCost = 0.001m,
    });
    await db.SaveChangesAsync(ct);

    return Results.Ok(new GenerateTextResponse(
        GeneratedText: generatedText));
});

// ---------------- Video (dual-provider: OpenAI Sora + NanoBanana Veo) ----------------
app.MapPost("/api/videos/generate", async (
    GenerateVideoRequest request,
    OpenAiVideoService openAiService,
    NanoBananaVideoService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Prompt))
        return Results.BadRequest("Prompt is required.");

    IVideoGenerationService service = request.Provider switch
    {
        VideoProvider.NanoBanana => nanoBananaService,
        _ => openAiService,
    };

    var result = await service.GenerateVideoAsync(request, ct);
    await SaveVideoAsync(db, result, isEdit: false, isComparison: false,
        quality: request.Quality, originalVideoUrl: null, requestedAspect: null, detectedAspect: null, ct: ct);

    return Results.Ok(result);
});

app.MapPost("/api/videos/compare", async (
    CompareVideoRequest request,
    OpenAiVideoService openAiService,
    NanoBananaVideoService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Prompt))
        return Results.BadRequest("Prompt is required.");

    // Run both providers in parallel; a failure in one must not sink the other.
    var openAiTask = TryGenerateVideoAsync(openAiService,
        new GenerateVideoRequest
        {
            Provider = VideoProvider.OpenAI,
            Prompt = request.Prompt,
            Model = "sora-2",
            Size = request.Size,
            Quality = request.Quality,
            DurationSeconds = request.DurationSeconds,
        },
        VideoProvider.OpenAI, ct);

    var nanoBananaTask = TryGenerateVideoAsync(nanoBananaService,
        new GenerateVideoRequest
        {
            Provider = VideoProvider.NanoBanana,
            Prompt = request.Prompt,
            Model = null,
            Size = request.Size,
            Quality = request.Quality,
            DurationSeconds = request.DurationSeconds,
        },
        VideoProvider.NanoBanana, ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);

    var openAiResult = await openAiTask;
    var nanoBananaResult = await nanoBananaTask;

    // Persist successful results sequentially (DbContext is not thread-safe), tagged as comparison.
    if (string.IsNullOrEmpty(openAiResult.Error))
        await SaveVideoAsync(db, openAiResult, isEdit: false, isComparison: true,
            quality: request.Quality, originalVideoUrl: null, requestedAspect: null, detectedAspect: null, ct: ct);
    if (string.IsNullOrEmpty(nanoBananaResult.Error))
        await SaveVideoAsync(db, nanoBananaResult, isEdit: false, isComparison: true,
            quality: request.Quality, originalVideoUrl: null, requestedAspect: null, detectedAspect: null, ct: ct);

    return Results.Ok(new CompareVideosResponse([openAiResult, nanoBananaResult]));
});

app.MapPost("/api/videos/edit", async (
    IFormFile sourceVideo,
    [FromForm] string prompt,
    [FromForm] string? provider,
    [FromForm] string? model,
    [FromForm] string? size,
    [FromForm] string? quality,
    [FromForm] int? durationSeconds,
    OpenAiVideoService openAiService,
    NanoBananaVideoService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    // Source video is read into memory only (used for aspect detection); never saved to disk.
    var (bytes, originalName, contentType, error) = await ReadVideoBytesAsync(sourceVideo, ct);
    if (error is not null)
        return error;

    if (!Enum.TryParse<VideoProvider>(provider, ignoreCase: true, out var providerEnum))
        providerEnum = VideoProvider.OpenAI;

    var (width, height) = VideoMetadata.ReadDimensions(bytes);
    var detectedAspect = VideoMetadata.InferAspectRatio(width, height);
    var requestedSize = string.IsNullOrWhiteSpace(size) ? null : size;
    var requestedAspect = requestedSize is null ? null : VideoSizes.AspectFor(requestedSize);
    var resolvedQuality = string.IsNullOrWhiteSpace(quality) ? "medium" : quality;
    var resolvedDuration = durationSeconds ?? 6;

    IVideoGenerationService service = providerEnum switch
    {
        VideoProvider.NanoBanana => nanoBananaService,
        _ => openAiService,
    };

    var editRequest = new EditVideoRequest
    {
        Provider = providerEnum,
        VideoBytes = bytes,
        OriginalFileName = originalName,
        ContentType = contentType,
        Prompt = prompt,
        Model = string.IsNullOrWhiteSpace(model) ? "sora-2" : model,
        Size = requestedSize,
        DetectedAspectRatio = detectedAspect,
        Quality = resolvedQuality,
        DurationSeconds = resolvedDuration,
    };

    var result = await service.EditVideoAsync(editRequest, ct);

    await SaveVideoAsync(db, result, isEdit: true, isComparison: false,
        quality: resolvedQuality, originalVideoUrl: null, requestedAspect: requestedAspect, detectedAspect: detectedAspect, ct: ct);

    return Results.Ok(new EditVideoResponse(
        VideoId: result.Id,
        Provider: result.Provider,
        Prompt: prompt,
        Model: result.Model,
        SourceFileName: originalName,
        PublicUrl: result.PublicUrl,
        FileName: result.FileName,
        Size: result.Size,
        RequestedAspectRatio: requestedAspect,
        DetectedAspectRatio: detectedAspect,
        AspectRatio: result.AspectRatio,
        Quality: resolvedQuality,
        DurationSeconds: result.DurationSeconds,
        GenerationTimeMs: result.GenerationTimeMs,
        EstimatedCost: result.EstimatedCost,
        Status: ContentStatus.Draft.ToString(),
        Message: "Video edit generated successfully."));
}).DisableAntiforgery();

app.MapPost("/api/videos/edit/compare", async (
    IFormFile sourceVideo,
    [FromForm] string prompt,
    [FromForm] string? size,
    [FromForm] string? quality,
    [FromForm] int? durationSeconds,
    OpenAiVideoService openAiService,
    NanoBananaVideoService nanoBananaService,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    var (bytes, originalName, contentType, error) = await ReadVideoBytesAsync(sourceVideo, ct);
    if (error is not null)
        return error;

    var (width, height) = VideoMetadata.ReadDimensions(bytes);
    var detectedAspect = VideoMetadata.InferAspectRatio(width, height);
    var requestedSize = string.IsNullOrWhiteSpace(size) ? null : size;
    var requestedAspect = requestedSize is null ? null : VideoSizes.AspectFor(requestedSize);
    var resolvedQuality = string.IsNullOrWhiteSpace(quality) ? "medium" : quality;
    var resolvedDuration = durationSeconds ?? 6;

    EditVideoRequest BuildRequest(VideoProvider p, string m) => new()
    {
        Provider = p,
        VideoBytes = bytes,
        OriginalFileName = originalName,
        ContentType = contentType,
        Prompt = prompt,
        Model = m,
        Size = requestedSize,
        DetectedAspectRatio = detectedAspect,
        Quality = resolvedQuality,
        DurationSeconds = resolvedDuration,
    };

    // One source upload, edited by both providers in parallel (partial failures tolerated).
    var openAiTask = TryEditVideoAsync(openAiService, BuildRequest(VideoProvider.OpenAI, "sora-2"), VideoProvider.OpenAI, ct);
    var nanoBananaTask = TryEditVideoAsync(nanoBananaService, BuildRequest(VideoProvider.NanoBanana, "veo"), VideoProvider.NanoBanana, ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);

    var openAiResult = await openAiTask;
    var nanoBananaResult = await nanoBananaTask;

    if (string.IsNullOrEmpty(openAiResult.Error))
        await SaveVideoAsync(db, openAiResult, isEdit: true, isComparison: true,
            quality: resolvedQuality, originalVideoUrl: null, requestedAspect: requestedAspect, detectedAspect: detectedAspect, ct: ct);
    if (string.IsNullOrEmpty(nanoBananaResult.Error))
        await SaveVideoAsync(db, nanoBananaResult, isEdit: true, isComparison: true,
            quality: resolvedQuality, originalVideoUrl: null, requestedAspect: requestedAspect, detectedAspect: detectedAspect, ct: ct);

    return Results.Ok(new CompareVideoEditResponse(
        SourceFileName: originalName,
        RequestedAspectRatio: requestedAspect,
        DetectedAspectRatio: detectedAspect,
        Results: [openAiResult, nanoBananaResult]));
}).DisableAntiforgery();

// ---------------- Status workflow ----------------
app.MapPatch("/api/images/{id:guid}/status", async (
    Guid id,
    UpdateStatusRequest request,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (!Enum.TryParse<ContentStatus>(request.Status, ignoreCase: true, out var status)
        || !Enum.IsDefined(status))
    {
        return Results.BadRequest($"Invalid status '{request.Status}'.");
    }

    var entity = await db.GeneratedImages.FindAsync([id], ct);
    if (entity is null)
        return Results.NotFound();

    entity.Status = status;
    entity.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync(ct);

    return Results.Ok(entity);
});

app.MapPatch("/api/texts/{id:guid}/status", async (
    Guid id,
    UpdateStatusRequest request,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (!Enum.TryParse<ContentStatus>(request.Status, ignoreCase: true, out var status)
        || !Enum.IsDefined(status))
    {
        return Results.BadRequest($"Invalid status '{request.Status}'.");
    }

    var entity = await db.GeneratedTexts.FindAsync([id], ct);
    if (entity is null)
        return Results.NotFound();

    entity.Status = status;
    entity.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync(ct);

    return Results.Ok(entity);
});

app.MapPatch("/api/videos/{id:guid}/status", async (
    Guid id,
    UpdateStatusRequest request,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (!Enum.TryParse<ContentStatus>(request.Status, ignoreCase: true, out var status)
        || !Enum.IsDefined(status))
    {
        return Results.BadRequest($"Invalid status '{request.Status}'.");
    }

    var entity = await db.GeneratedVideos.FindAsync([id], ct);
    if (entity is null)
        return Results.NotFound();

    entity.Status = status;
    entity.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync(ct);

    return Results.Ok(entity);
});

// ---------------- History ----------------
app.MapGet("/api/images/history", async (AppDbContext db, CancellationToken ct) =>
{
    var items = await db.GeneratedImages
        .OrderByDescending(x => x.CreatedAt)
        .Select(x => new
        {
            id = x.Id,
            prompt = x.Prompt,
            provider = x.Provider,
            model = x.Model,
            generationTimeMs = x.GenerationTimeMs,
            estimatedCost = x.EstimatedCost,
            imageUrl = x.GeneratedImageUrl,
            originalImageUrl = x.OriginalImageUrl,
            isComparisonResult = x.IsComparisonResult,
            size = x.Size,
            quality = x.Quality,
            type = x.OriginalImageUrl != null ? "edit" : "generate",
            status = x.Status.ToString(),
            createdAt = x.CreatedAt,
            updatedAt = x.UpdatedAt,
        })
        .ToListAsync(ct);

    return Results.Ok(items);
});

app.MapGet("/api/texts/history", async (AppDbContext db, CancellationToken ct) =>
{
    var items = await db.GeneratedTexts
        .OrderByDescending(x => x.CreatedAt)
        .Select(x => new
        {
            id = x.Id,
            prompt = x.Prompt,
            generatedText = x.GeneratedTextValue,
            provider = x.Provider,
            model = x.Model,
            generationTimeMs = x.GenerationTimeMs,
            estimatedCost = x.EstimatedCost,
            status = x.Status.ToString(),
            createdAt = x.CreatedAt,
            updatedAt = x.UpdatedAt,
        })
        .ToListAsync(ct);

    return Results.Ok(items);
});

app.MapGet("/api/videos/history", async (AppDbContext db, CancellationToken ct) =>
{
    var items = await db.GeneratedVideos
        .OrderByDescending(x => x.CreatedAt)
        .Select(x => new
        {
            id = x.Id,
            provider = x.Provider,
            prompt = x.Prompt,
            model = x.Model,
            fileName = x.FileName,
            publicUrl = x.PublicUrl,
            durationSeconds = x.DurationSeconds,
            size = x.Size,
            quality = x.Quality,
            aspectRatio = x.AspectRatio,
            isEdit = x.IsEdit,
            isComparisonResult = x.IsComparisonResult,
            originalVideoUrl = x.OriginalVideoUrl,
            requestedAspectRatio = x.RequestedAspectRatio,
            detectedAspectRatio = x.DetectedAspectRatio,
            generationTimeMs = x.GenerationTimeMs,
            estimatedCost = x.EstimatedCost,
            status = x.Status.ToString(),
            createdAt = x.CreatedAt,
            updatedAt = x.UpdatedAt,
        })
        .ToListAsync(ct);

    return Results.Ok(items);
});

// Unified Kanban feed: images + texts + videos in one newest-first array.
app.MapGet("/api/social-posts", async (AppDbContext db, CancellationToken ct) =>
{
    var images = await db.GeneratedImages.AsNoTracking().ToListAsync(ct);
    var texts = await db.GeneratedTexts.AsNoTracking().ToListAsync(ct);
    var videos = await db.GeneratedVideos.AsNoTracking().ToListAsync(ct);

    var items = images
        .Select(MapImageItem)
        .Concat(texts.Select(MapTextItem))
        .Concat(videos.Select(MapVideoItem))
        .OrderByDescending(x => x.CreatedAt)
        .ToList();

    return Results.Ok(items);
});

// Single unified item (image, text or video) for the details page / deep-linking.
app.MapGet("/api/social-posts/{id:guid}", async (Guid id, AppDbContext db, CancellationToken ct) =>
{
    var image = await db.GeneratedImages.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    if (image is not null)
        return Results.Ok(MapImageItem(image));

    var text = await db.GeneratedTexts.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    if (text is not null)
        return Results.Ok(MapTextItem(text));

    var video = await db.GeneratedVideos.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    if (video is not null)
        return Results.Ok(MapVideoItem(video));

    return Results.NotFound();
});

app.MapGet("/health", () => Results.Ok(new { status = "healthy" }))
    .WithName("Health")
    .WithDescription("Health check endpoint");

//----------------------- END Minimum API ---------------------------------------





app.Run();


// Validates an uploaded image, uploads it to Supabase Storage, and returns its bytes + public URL.
static async Task<(byte[] Bytes, string FileName, string ContentType, string Url, IResult? Error)>
    ReadAndSaveUploadAsync(IFormFile? image, SupabaseStorageService storage, CancellationToken ct)
{
    if (image is null || image.Length == 0)
        return (default!, default!, default!, default!, Results.BadRequest("An image file is required."));

    const long maxBytes = 10 * 1024 * 1024;
    if (image.Length > maxBytes)
        return (default!, default!, default!, default!, Results.BadRequest("Image exceeds the 10 MB limit."));

    var allowed = new[] { "image/png", "image/jpeg", "image/jpg", "image/webp" };
    if (!allowed.Contains(image.ContentType, StringComparer.OrdinalIgnoreCase))
        return (default!, default!, default!, default!,
            Results.BadRequest("Unsupported file type. Use PNG, JPG, JPEG or WEBP."));

    using var ms = new MemoryStream();
    await image.CopyToAsync(ms, ct);
    var bytes = ms.ToArray();

    var ext = Path.GetExtension(image.FileName);
    if (string.IsNullOrWhiteSpace(ext))
        ext = ".png";

    var url = await storage.UploadBytesAsync(bytes, ext, image.ContentType, "images");

    return (bytes, image.FileName, image.ContentType, url, null);
}

// Validates an uploaded source video and reads it into memory (never written to disk —
// only used for aspect-ratio detection). Avoids relying on App Service's ephemeral disk.
static async Task<(byte[] Bytes, string FileName, string ContentType, IResult? Error)>
    ReadVideoBytesAsync(IFormFile? video, CancellationToken ct)
{
    if (video is null || video.Length == 0)
        return (default!, default!, default!, Results.BadRequest("A video file is required."));

    const long maxBytes = 100 * 1024 * 1024;
    if (video.Length > maxBytes)
        return (default!, default!, default!, Results.BadRequest("Video exceeds the 100 MB limit."));

    var allowed = new[] { "video/mp4", "video/quicktime", "video/webm" };
    var okType = allowed.Contains(video.ContentType, StringComparer.OrdinalIgnoreCase)
        || (video.ContentType?.StartsWith("video/", StringComparison.OrdinalIgnoreCase) ?? false);
    if (!okType)
        return (default!, default!, default!,
            Results.BadRequest("Unsupported file type. Upload an MP4, MOV or WEBM video."));

    using var ms = new MemoryStream();
    await video.CopyToAsync(ms, ct);

    return (ms.ToArray(), video.FileName, video.ContentType ?? "video/mp4", null);
}

// Persists a text-to-image generation (or compare) result as a Draft row.
static async Task SaveImageAsync(
    AppDbContext db,
    GenerateImageResponse result,
    bool isComparison,
    string? originalImageUrl,
    long elapsedMs,
    string? size,
    string? quality,
    CancellationToken ct)
{
    db.GeneratedImages.Add(new GeneratedImage
    {
        Prompt = result.Prompt,
        Provider = result.Provider,
        Model = result.Model,
        GeneratedImageUrl = result.PublicUrl,
        OriginalImageUrl = originalImageUrl,
        IsComparisonResult = isComparison,
        Size = size,
        Quality = quality,
        Status = ContentStatus.Draft,
        GenerationTimeMs = elapsedMs,
        EstimatedCost = CostForImage(result.Provider),
    });
    await db.SaveChangesAsync(ct);
}

// Persists an image-to-image edit (or edit-compare) result as a Draft row.
static async Task SaveEditAsync(
    AppDbContext db,
    EditImageResponse result,
    bool isComparison,
    string? size,
    string? quality,
    CancellationToken ct)
{
    db.GeneratedImages.Add(new GeneratedImage
    {
        Prompt = result.Prompt,
        Provider = result.Provider,
        Model = result.Model,
        GeneratedImageUrl = result.PublicUrl,
        OriginalImageUrl = result.OriginalImageUrl,
        IsComparisonResult = isComparison,
        Size = size,
        Quality = quality,
        Status = ContentStatus.Draft,
        GenerationTimeMs = result.GenerationTimeMs,
        EstimatedCost = CostForImage(result.Provider),
    });
    await db.SaveChangesAsync(ct);
}

// Runs a provider generation, capturing failures as an error result (with per-provider timing).
static async Task<(GenerateImageResponse Result, long ElapsedMs)> TryGenerateAsync(
    IImageGenerationService service,
    GenerateImageRequest request,
    string provider,
    string model,
    CancellationToken ct)
{
    var sw = Stopwatch.StartNew();
    try
    {
        var result = await service.GenerateImageAsync(request, ct);
        sw.Stop();
        return (result, sw.ElapsedMilliseconds);
    }
    catch (Exception ex)
    {
        sw.Stop();
        return (
            new GenerateImageResponse("", provider, model, request.Prompt, "", "", Error: ex.Message),
            sw.ElapsedMilliseconds);
    }
}

// Runs a provider edit, capturing failures as an error result.
static async Task<EditImageResponse> TryEditAsync(
    IImageGenerationService service,
    EditImageRequest request,
    string provider,
    string model,
    CancellationToken ct)
{
    try
    {
        return await service.EditImageAsync(request, ct);
    }
    catch (Exception ex)
    {
        return new EditImageResponse("", provider, model, request.Prompt, request.OriginalFileName,
            request.OriginalImageUrl, "", "", 0, Error: ex.Message);
    }
}

// Simple per-provider cost estimate for the prototype (per generated image).
static decimal CostForImage(string provider) =>
    provider.Equals("NanoBanana", StringComparison.OrdinalIgnoreCase) ? 0.039m : 0.04m;

// Persists a video result (generate or edit, single or comparison) as a Draft row.
static async Task SaveVideoAsync(
    AppDbContext db,
    VideoResult result,
    bool isEdit,
    bool isComparison,
    string? quality,
    string? originalVideoUrl,
    string? requestedAspect,
    string? detectedAspect,
    CancellationToken ct)
{
    db.GeneratedVideos.Add(new GeneratedVideo
    {
        Id = result.Id == Guid.Empty ? Guid.NewGuid() : result.Id,
        Provider = result.Provider.ToString(),
        Prompt = result.Prompt,
        Model = result.Model,
        PublicUrl = result.PublicUrl,
        FileName = result.FileName,
        DurationSeconds = result.DurationSeconds,
        Size = result.Size,
        AspectRatio = result.AspectRatio,
        Quality = quality,
        IsEdit = isEdit,
        IsComparisonResult = isComparison,
        OriginalVideoUrl = originalVideoUrl,
        RequestedAspectRatio = requestedAspect,
        DetectedAspectRatio = detectedAspect,
        Status = ContentStatus.Draft,
        GenerationTimeMs = result.GenerationTimeMs,
        EstimatedCost = result.EstimatedCost,
    });
    await db.SaveChangesAsync(ct);
}

// Runs a provider video generation, capturing failures as an error result (partial-failure tolerant).
static async Task<VideoResult> TryGenerateVideoAsync(
    IVideoGenerationService service,
    GenerateVideoRequest request,
    VideoProvider provider,
    CancellationToken ct)
{
    var sw = Stopwatch.StartNew();
    try
    {
        return await service.GenerateVideoAsync(request, ct);
    }
    catch (Exception ex)
    {
        sw.Stop();
        var size = VideoSizes.Snap(request.Size);
        return new VideoResult(Guid.Empty, provider, request.Model ?? "", request.Prompt, "", "",
            request.DurationSeconds, size, VideoSizes.AspectFor(size), sw.ElapsedMilliseconds, 0m, "Failed", DateTime.UtcNow, ex.Message);
    }
}

// Runs a provider video edit, capturing failures as an error result.
static async Task<VideoResult> TryEditVideoAsync(
    IVideoGenerationService service,
    EditVideoRequest request,
    VideoProvider provider,
    CancellationToken ct)
{
    var sw = Stopwatch.StartNew();
    try
    {
        return await service.EditVideoAsync(request, ct);
    }
    catch (Exception ex)
    {
        sw.Stop();
        var size = request.Size is { Length: > 0 }
            ? VideoSizes.Snap(request.Size)
            : VideoSizes.SizeForAspect(request.DetectedAspectRatio);
        return new VideoResult(Guid.Empty, provider, request.Model, request.Prompt, "", "",
            request.DurationSeconds, size, VideoSizes.AspectFor(size), sw.ElapsedMilliseconds, 0m, "Failed", DateTime.UtcNow, ex.Message);
    }
}

// ----- Unified Social Post mapping -----
static SocialPostItem MapImageItem(GeneratedImage x) => new(
    Id: x.Id,
    Type: "image",
    Status: x.Status.ToString(),
    Prompt: x.Prompt,
    Provider: x.Provider,
    Model: x.Model,
    ImageUrl: x.GeneratedImageUrl,
    OriginalImageUrl: x.OriginalImageUrl,
    GeneratedText: null,
    GenerationTimeMs: x.GenerationTimeMs,
    EstimatedCost: x.EstimatedCost,
    IsComparisonResult: x.IsComparisonResult,
    Size: x.Size,
    Quality: x.Quality,
    CreatedAt: x.CreatedAt,
    UpdatedAt: x.UpdatedAt);

static SocialPostItem MapTextItem(GeneratedText x) => new(
    Id: x.Id,
    Type: "text",
    Status: x.Status.ToString(),
    Prompt: x.Prompt,
    Provider: x.Provider,
    Model: x.Model,
    ImageUrl: null,
    OriginalImageUrl: null,
    GeneratedText: x.GeneratedTextValue,
    GenerationTimeMs: x.GenerationTimeMs,
    EstimatedCost: x.EstimatedCost,
    IsComparisonResult: false,
    Size: null,
    Quality: null,
    CreatedAt: x.CreatedAt,
    UpdatedAt: x.UpdatedAt);

static SocialPostItem MapVideoItem(GeneratedVideo x) => new(
    Id: x.Id,
    Type: "video",
    Status: x.Status.ToString(),
    Prompt: x.Prompt,
    Provider: x.Provider,
    Model: x.Model,
    ImageUrl: null,
    OriginalImageUrl: null,
    GeneratedText: null,
    GenerationTimeMs: x.GenerationTimeMs,
    EstimatedCost: x.EstimatedCost,
    IsComparisonResult: x.IsComparisonResult,
    Size: x.Size,
    Quality: x.Quality,
    CreatedAt: x.CreatedAt,
    UpdatedAt: x.UpdatedAt,
    VideoUrl: x.PublicUrl,
    DurationSeconds: x.DurationSeconds,
    AspectRatio: x.AspectRatio,
    IsEdit: x.IsEdit);
