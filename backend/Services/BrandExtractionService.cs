using System.Text.Json;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Orchestrates brand-guidelines extraction: hand the PDF to <see cref="OpenAiTextService"/>,
/// then deserialize + validate the model's JSON into a usable <see cref="BrandProfile"/>. Parsing
/// is a pure seam (<see cref="ParseAndValidate"/>) so it can be tested without HTTP.
/// </summary>
public sealed class BrandExtractionService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly OpenAiTextService openAiText;

    public BrandExtractionService(OpenAiTextService openAiText)
    {
        this.openAiText = openAiText;
    }

    public async Task<BrandExtractionResult> ExtractAsync(
        byte[] pdfBytes,
        string filename,
        CancellationToken ct)
    {
        var json = await openAiText.ExtractBrandProfileAsync(pdfBytes, filename, ct);
        return ParseAndValidate(json);
    }

    /// <summary>
    /// Deserialize the model JSON (tolerating ```json fences) and validate it. A parse failure or
    /// an unusable profile (e.g. no valid primary colour) is <see cref="BrandExtractionStatus.Unreadable"/>.
    /// </summary>
    internal static BrandExtractionResult ParseAndValidate(string json)
    {
        BrandProfile? parsed;
        try
        {
            parsed = JsonSerializer.Deserialize<BrandProfile>(StripFences(json), JsonOptions);
        }
        catch (JsonException)
        {
            return BrandExtractionResult.Unreadable(["The document could not be parsed into a brand profile."]);
        }

        return BrandProfileValidator.TryValidate(parsed, out var clean, out var errors)
            ? BrandExtractionResult.Success(clean)
            : BrandExtractionResult.Unreadable(errors);
    }

    /// <summary>Strip a leading/trailing markdown code fence (```json … ```), if present.</summary>
    private static string StripFences(string json)
    {
        var trimmed = json.Trim();
        if (!trimmed.StartsWith("```", StringComparison.Ordinal))
            return trimmed;

        var firstNewline = trimmed.IndexOf('\n');
        if (firstNewline >= 0)
            trimmed = trimmed[(firstNewline + 1)..];
        if (trimmed.EndsWith("```", StringComparison.Ordinal))
            trimmed = trimmed[..^3];

        return trimmed.Trim();
    }
}
