using System.Net.Http.Headers;
using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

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
builder.Services.AddSingleton<GenerationHistoryStore>();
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

    var result = await service.GenerateImageAsync(request, ct);

    return Results.Ok(result);
});

app.MapPost("/api/images/compare", async (
    CompareImagesRequest request,
    OpenAiImageService openAiService,
    NanoBananaImageService nanoBananaService,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Prompt))
    {
        return Results.BadRequest("Prompt is required.");
    }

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

    var response = new CompareImagesResponse(
        Results:
        [
            await openAiTask,
            await nanoBananaTask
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

    var response = new CompareEditResponse(
        Results:
        [
            await openAiTask,
            await nanoBananaTask
        ]);

    return Results.Ok(response);
}).DisableAntiforgery();

app.MapPost("/api/text/generate", async (
    GenerateTextRequest request,
    OpenAiTextService textService,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Brief))
    {
        return Results.BadRequest("Brief is required.");
    }

    var generatedText =
        await textService.GenerateMarketingTextAsync(
            request.Brief,
            ct);

    return Results.Ok(new GenerateTextResponse(
        GeneratedText: generatedText));
});

app.MapGet("/api/images/history", (GenerationHistoryStore store) =>
{
    return Results.Ok(store.GetAll());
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
