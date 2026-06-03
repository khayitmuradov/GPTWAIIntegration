using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Entities;

public sealed class GeneratedText
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Prompt { get; set; } = string.Empty;
    public string GeneratedTextValue { get; set; } = string.Empty;

    public string Provider { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;

    public ContentStatus Status { get; set; } = ContentStatus.Draft;

    public long GenerationTimeMs { get; set; }
    public decimal EstimatedCost { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
