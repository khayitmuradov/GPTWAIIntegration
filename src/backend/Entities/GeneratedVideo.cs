using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Entities;

public sealed class GeneratedVideo
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Prompt { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;

    public string PublicUrl { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;

    public int DurationSeconds { get; set; }

    /// <summary>Requested aspect ratio (e.g. "16:9", "9:16", "1:1") — used to restore/regenerate.</summary>
    public string? AspectRatio { get; set; }

    public ContentStatus Status { get; set; } = ContentStatus.Draft;

    public decimal EstimatedCost { get; set; }
    public long GenerationTimeMs { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
