using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Entities;

public sealed class GeneratedText
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Prompt { get; set; } = string.Empty;
    public string GeneratedTextValue { get; set; } = string.Empty;

    public string Provider { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;

    /// <summary>Optional source image (Supabase public URL) used as vision context. Null for text-only.</summary>
    public string? ImageUrl { get; set; }
    public string? ImageFileName { get; set; }

    public ContentStatus Status { get; set; } = ContentStatus.Draft;

    public long GenerationTimeMs { get; set; }
    public decimal EstimatedCost { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
