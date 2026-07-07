using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Stores a SINGLE Brand Guidelines PDF on the local filesystem.
///
/// Phase 1 MVP: storage only — no database, no PDF parsing, no AI, no background
/// work. A new upload replaces the previous file (the folder holds at most one
/// PDF), and the filesystem is the source of truth: metadata is derived from the
/// stored file rather than persisted separately.
/// </summary>
public sealed class BrandGuidelinesStorageService
{
    /// <summary>Maximum accepted PDF size (25 MB).</summary>
    public const long MaxBytes = 25L * 1024 * 1024;

    private readonly string directory;

    public BrandGuidelinesStorageService(IWebHostEnvironment env)
    {
        directory = Path.Combine(env.ContentRootPath, "App_Data", "brand-guidelines");
    }

    /// <summary>The stored PDF's metadata, or null when none is stored.</summary>
    public BrandGuidelinesMetadata? Get()
    {
        var path = CurrentFile();
        if (path is null) return null;
        return new BrandGuidelinesMetadata(Path.GetFileName(path), File.GetLastWriteTimeUtc(path));
    }

    /// <summary>
    /// Save the uploaded PDF, replacing any existing one. The caller validates the
    /// file (single .pdf, size); this only persists it.
    /// </summary>
    public async Task<BrandGuidelinesMetadata> SaveAsync(IFormFile file, CancellationToken ct)
    {
        Directory.CreateDirectory(directory);
        ClearFiles();

        var fileName = SafeFileName(file.FileName);
        var path = Path.Combine(directory, fileName);

        await using (var stream = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            await file.CopyToAsync(stream, ct);
        }

        return new BrandGuidelinesMetadata(fileName, File.GetLastWriteTimeUtc(path));
    }

    /// <summary>Remove the stored PDF, if any.</summary>
    public void Delete() => ClearFiles();

    /// <summary>The single stored file (any extension — only a PDF is ever written), or null.</summary>
    private string? CurrentFile()
    {
        if (!Directory.Exists(directory)) return null;
        return Directory.EnumerateFiles(directory).FirstOrDefault();
    }

    private void ClearFiles()
    {
        if (!Directory.Exists(directory)) return;
        foreach (var existing in Directory.EnumerateFiles(directory))
        {
            File.Delete(existing);
        }
    }

    /// <summary>Strip any path and fall back to a default; keeps a single .pdf on disk.</summary>
    private static string SafeFileName(string? original)
    {
        var name = Path.GetFileName(original ?? string.Empty).Trim();
        return string.IsNullOrEmpty(name) ? "brand-guidelines.pdf" : name;
    }
}
