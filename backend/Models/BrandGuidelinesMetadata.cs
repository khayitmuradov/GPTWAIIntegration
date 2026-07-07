namespace GPTW.Plus.Api.Models;

/// <summary>
/// Metadata for the single stored Brand Guidelines PDF (Phase 1 MVP — no file
/// content, no parsing). Derived from the stored file on disk.
/// </summary>
public sealed record BrandGuidelinesMetadata(
    string FileName,
    DateTime UploadedAt);
