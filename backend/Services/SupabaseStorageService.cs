using FileOptions = Supabase.Storage.FileOptions;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Uploads generated media and source uploads to Supabase Storage and returns public URLs,
/// replacing local wwwroot file storage (so the app is stateless on hosts with ephemeral disks).
/// </summary>
public sealed class SupabaseStorageService
{
    private readonly Supabase.Client client;
    private readonly ILogger<SupabaseStorageService> logger;
    private readonly SemaphoreSlim initLock = new(1, 1);
    private bool initialized;

    public SupabaseStorageService(IConfiguration config, ILogger<SupabaseStorageService> logger)
    {
        this.logger = logger;

        var url = config["Supabase:Url"];
        var anonKey = config["Supabase:AnonKey"];
        if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(anonKey))
        {
            throw new InvalidOperationException(
                "Supabase:Url and Supabase:AnonKey must be configured in appsettings.json.");
        }

        // The SDK needs the project origin (e.g. https://xxx.supabase.co) — it appends
        // "/storage/v1/..." itself. Strip any path such as "/rest/v1/" to avoid a malformed
        // request URL ("Invalid path specified in request URL").
        client = new Supabase.Client(NormalizeProjectUrl(url), anonKey);
    }

    /// <summary>Uploads an uploaded form file and returns its public URL.</summary>
    public async Task<string> UploadFileAsync(IFormFile file, string bucketName)
    {
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        return await UploadBytesAsync(ms.ToArray(), Path.GetExtension(file.FileName), file.ContentType, bucketName);
    }

    /// <summary>Uploads raw bytes (e.g. an AI-generated image/video) and returns its public URL.</summary>
    public async Task<string> UploadBytesAsync(byte[] bytes, string? extension, string? contentType, string bucketName)
    {
        await EnsureInitializedAsync();

        // Supabase object path rules: no leading slash, no bucket name, safe chars only.
        // e.g. "a3f2b1c4d5e6f7a8b9c0d1e2f3a4b5c6.png"
        var fileName = Guid.NewGuid().ToString("N") + NormalizeExtension(extension);

        var storage = client.Storage.From(bucketName);
        await storage.Upload(bytes, fileName, new FileOptions
        {
            ContentType = string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType,
            Upsert = false,
        });

        var publicUrl = storage.GetPublicUrl(fileName);
        logger.LogInformation(
            "Uploaded {Path} ({Bytes} bytes) to Supabase bucket '{Bucket}'", fileName, bytes.Length, bucketName);
        return publicUrl;
    }

    /// <summary>Deletes a previously uploaded file given its public URL (cleanup).</summary>
    public async Task DeleteFileAsync(string fileUrl, string bucketName)
    {
        var path = ExtractObjectPath(fileUrl, bucketName);
        if (string.IsNullOrWhiteSpace(path))
        {
            logger.LogWarning(
                "Could not derive a storage path from '{Url}' for bucket '{Bucket}'; skipping delete.",
                fileUrl, bucketName);
            return;
        }

        await EnsureInitializedAsync();
        await client.Storage.From(bucketName).Remove(new List<string> { path });
        logger.LogInformation("Deleted {Path} from Supabase bucket '{Bucket}'", path, bucketName);
    }

    /// <summary>
    /// Initialize the client once before first use. Some SDK versions expect this; it is
    /// resilient — storage uses the configured key for auth, so a failed init is non-fatal.
    /// </summary>
    private async Task EnsureInitializedAsync()
    {
        if (initialized) return;
        await initLock.WaitAsync();
        try
        {
            if (initialized) return;
            try
            {
                await client.InitializeAsync();
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Supabase InitializeAsync failed; continuing with storage key auth.");
            }
            initialized = true;
        }
        finally
        {
            initLock.Release();
        }
    }

    /// <summary>Reduce a configured URL to its scheme://host origin (drops /rest/v1/ etc.).</summary>
    private static string NormalizeProjectUrl(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri)
            ? uri.GetLeftPart(UriPartial.Authority)
            : url.TrimEnd('/');

    /// <summary>Ensure the extension is empty or starts with a dot (e.g. "png" -> ".png").</summary>
    private static string NormalizeExtension(string? extension)
    {
        if (string.IsNullOrWhiteSpace(extension)) return string.Empty;
        var ext = extension.Trim();
        return ext.StartsWith('.') ? ext : "." + ext;
    }

    /// <summary>
    /// Public URLs look like {url}/storage/v1/object/public/{bucket}/{path}. Pull {path} back out.
    /// </summary>
    private static string? ExtractObjectPath(string fileUrl, string bucketName)
    {
        if (string.IsNullOrWhiteSpace(fileUrl)) return null;
        var marker = $"/public/{bucketName}/";
        var idx = fileUrl.IndexOf(marker, StringComparison.OrdinalIgnoreCase);
        return idx >= 0 ? fileUrl[(idx + marker.Length)..] : null;
    }
}
