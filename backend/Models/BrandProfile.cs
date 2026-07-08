namespace GPTW.Plus.Api.Models;

/// <summary>
/// A machine-usable summary of a company's brand guidelines, extracted from an uploaded PDF
/// (or entered manually) and used to steer Activate+ generation. Mirrors the TS interface
/// BrandProfile. Fully optional — when null, generation behaves exactly as before.
/// </summary>
public sealed record BrandProfile(
    string? BrandName,
    BrandColors Colors,
    BrandTypography Typography,
    IReadOnlyList<string> ToneOfVoice,
    string ImageryStyle,
    IReadOnlyList<string> Avoid);

/// <summary>Brand colours. <see cref="Primary"/> is required (#RRGGBB); the rest are optional.</summary>
public sealed record BrandColors(
    string Primary,
    string? Secondary,
    IReadOnlyList<string> Accents);

/// <summary>Typographic identity, described in words an image model can act on.</summary>
public sealed record BrandTypography(
    string? PrimaryFont,
    string StyleDescription);
