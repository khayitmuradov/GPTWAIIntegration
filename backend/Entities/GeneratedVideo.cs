using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Entities;

public sealed class GeneratedVideo
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Provider { get; set; } = "OpenAI";
    public string Prompt { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;

    public string PublicUrl { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;

    public int DurationSeconds { get; set; }

    /// <summary>Exact pixel resolution generated (e.g. "1280x720").</summary>
    public string? Size { get; set; }

    /// <summary>Requested quality (low/medium/high).</summary>
    public string? Quality { get; set; }

    /// <summary>True when this row is one entry of a provider comparison.</summary>
    public bool IsComparisonResult { get; set; }

    /// <summary>Effective aspect ratio (e.g. "16:9", "9:16", "1:1") — used to restore/regenerate.</summary>
    public string? AspectRatio { get; set; }

    // ----- Video-to-video edit fields -----

    /// <summary>True when this row was produced via the edit flow (vs. text-to-video generation).</summary>
    public bool IsEdit { get; set; }

    /// <summary>Public URL of the uploaded source video (edit flow only).</summary>
    public string? OriginalVideoUrl { get; set; }

    /// <summary>Caller-requested output ratio (null = preserve the source ratio).</summary>
    public string? RequestedAspectRatio { get; set; }

    /// <summary>Ratio inferred from the uploaded source video's dimensions.</summary>
    public string? DetectedAspectRatio { get; set; }

    public ContentStatus Status { get; set; } = ContentStatus.Draft;

    public decimal EstimatedCost { get; set; }
    public long GenerationTimeMs { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
