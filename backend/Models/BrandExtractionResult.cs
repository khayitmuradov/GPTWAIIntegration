namespace GPTW.Plus.Api.Models;

/// <summary>Outcome of a brand-guidelines extraction.</summary>
public enum BrandExtractionStatus
{
    /// <summary>A usable profile was extracted and validated.</summary>
    Success,

    /// <summary>The model output couldn't be parsed/validated into a usable profile (→ 422).</summary>
    Unreadable,
}

/// <summary>The result of parsing + validating an extraction response.</summary>
public sealed record BrandExtractionResult(
    BrandExtractionStatus Status,
    BrandProfile? Profile,
    IReadOnlyList<string> Errors)
{
    public static BrandExtractionResult Success(BrandProfile profile) =>
        new(BrandExtractionStatus.Success, profile, []);

    public static BrandExtractionResult Unreadable(IReadOnlyList<string> errors) =>
        new(BrandExtractionStatus.Unreadable, null, errors);
}
