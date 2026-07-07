using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Stores a SINGLE Brand Guidelines PDF on the local filesystem, plus its
/// extracted-text sidecar (Phase 2).
///
/// No database, no AI, no background work. A new upload replaces the previous
/// pair (the folder holds at most one PDF and its .txt), and the filesystem is
/// the source of truth: metadata is derived from the stored PDF.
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
        var path = CurrentPdf();
        if (path is null) return null;
        return new BrandGuidelinesMetadata(Path.GetFileName(path), File.GetLastWriteTimeUtc(path));
    }

    /// <summary>
    /// Save the uploaded PDF plus its extracted text, replacing any existing pair.
    /// The caller validates the file (single .pdf, size) and extracts the text; this
    /// only persists them side by side (e.g. brand-guidelines.pdf + brand-guidelines.txt).
    /// </summary>
    public async Task<BrandGuidelinesMetadata> SaveAsync(
        byte[] pdfBytes,
        string? originalFileName,
        string extractedText,
        CancellationToken ct)
    {
        Directory.CreateDirectory(directory);
        ClearFiles(); // drop the previous PDF + its extracted text

        var fileName = SafeFileName(originalFileName);
        var pdfPath = Path.Combine(directory, fileName);
        await File.WriteAllBytesAsync(pdfPath, pdfBytes, ct);

        // Extracted text saved beside the PDF, e.g. brand-guidelines.txt.
        var textPath = Path.ChangeExtension(pdfPath, ".txt");
        await File.WriteAllTextAsync(textPath, extractedText, ct);

        return new BrandGuidelinesMetadata(fileName, File.GetLastWriteTimeUtc(pdfPath));
    }

    /// <summary>Remove the stored PDF and its extracted text, if any.</summary>
    public void Delete() => ClearFiles();

    /// <summary>The stored PDF (i.e. the non-.txt file), or null when none.</summary>
    private string? CurrentPdf()
    {
        if (!Directory.Exists(directory)) return null;
        return Directory.EnumerateFiles(directory).FirstOrDefault(path => !IsTextSidecar(path));
    }

    private static bool IsTextSidecar(string path) =>
        string.Equals(Path.GetExtension(path), ".txt", StringComparison.OrdinalIgnoreCase);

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
