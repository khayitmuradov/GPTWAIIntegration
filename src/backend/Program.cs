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

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:4200", "https://localhost:4200")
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
builder.Services.AddScoped<NanoBananaImageService>();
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

    var sw = Stopwatch.StartNew();

    var openAiTask = openAiService.GenerateImageAsync(
        new GenerateImageRequest(
            Provider: ImageProvider.OpenAI,
            Prompt: request.Prompt,
            Size: request.Size,
            Quality: request.Quality,
            Model: "gpt-image-2"
        ),
        ct);

    var nanoBananaTask = nanoBananaService.GenerateImageAsync(
        new GenerateImageRequest(
            Provider: ImageProvider.NanoBanana,
            Prompt: request.Prompt,
            Size: request.Size,
            Quality: request.Quality,
            Model: "gpt-image-2"
        ),
        ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);
    sw.Stop();

    var openAiResult = await openAiTask;
    var nanoBananaResult = await nanoBananaTask;

    // Persist each provider's output as its own row (no separate comparison table).
    await SaveImageAsync(db, openAiResult, isComparison: true, originalImageUrl: null,
        elapsedMs: sw.ElapsedMilliseconds, size: request.Size, quality: request.Quality, ct: ct);
    await SaveImageAsync(db, nanoBananaResult, isComparison: true, originalImageUrl: null,
        elapsedMs: sw.ElapsedMilliseconds, size: request.Size, quality: request.Quality, ct: ct);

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
    IWebHostEnvironment env,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    var (bytes, originalName, contentType, originalUrl, error) =
        await ReadAndSaveUploadAsync(image, env, ct);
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
    IWebHostEnvironment env,
    AppDbContext db,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(prompt))
        return Results.BadRequest("Prompt is required.");

    var (bytes, originalName, contentType, originalUrl, error) =
        await ReadAndSaveUploadAsync(image, env, ct);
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

    var openAiTask = openAiService.EditImageAsync(BuildRequest(), ct);
    var nanoBananaTask = nanoBananaService.EditImageAsync(BuildRequest(), ct);

    await Task.WhenAll(openAiTask, nanoBananaTask);

    var openAiResult = await openAiTask;
    var nanoBananaResult = await nanoBananaTask;

    // Persist each provider's edit as its own row, flagged as a comparison result.
    await SaveEditAsync(db, openAiResult, isComparison: true, size, quality, ct);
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

// Unified Kanban feed: images + texts in one newest-first array.
app.MapGet("/api/social-posts", async (AppDbContext db, CancellationToken ct) =>
{
    var images = await db.GeneratedImages.AsNoTracking().ToListAsync(ct);
    var texts = await db.GeneratedTexts.AsNoTracking().ToListAsync(ct);

    var items = images
        .Select(MapImageItem)
        .Concat(texts.Select(MapTextItem))
        .OrderByDescending(x => x.CreatedAt)
        .ToList();

    return Results.Ok(items);
});

// Single unified item (image or text) for the details page / deep-linking.
app.MapGet("/api/social-posts/{id:guid}", async (Guid id, AppDbContext db, CancellationToken ct) =>
{
    var image = await db.GeneratedImages.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    if (image is not null)
        return Results.Ok(MapImageItem(image));

    var text = await db.GeneratedTexts.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
    if (text is not null)
        return Results.Ok(MapTextItem(text));

    return Results.NotFound();
});

app.MapGet("/health", () => Results.Ok(new { status = "healthy" }))
    .WithName("Health")
    .WithDescription("Health check endpoint");

//----------------------- END Minimum API ---------------------------------------





app.Run();


// Validates and persists an uploaded image, returning its bytes + public URL.
static async Task<(byte[] Bytes, string FileName, string ContentType, string Url, IResult? Error)>
    ReadAndSaveUploadAsync(IFormFile? image, IWebHostEnvironment env, CancellationToken ct)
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

    var savedName = $"{Guid.NewGuid():N}-original{ext}";
    var folder = Path.Combine(env.WebRootPath ?? "wwwroot", "uploads");
    Directory.CreateDirectory(folder);
    await File.WriteAllBytesAsync(Path.Combine(folder, savedName), bytes, ct);

    return (bytes, image.FileName, image.ContentType, $"/uploads/{savedName}", null);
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

// Simple per-provider cost estimate for the prototype.
static decimal CostForImage(string provider) =>
    provider.Equals("OpenAI", StringComparison.OrdinalIgnoreCase) ? 0.04m : 0m;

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
