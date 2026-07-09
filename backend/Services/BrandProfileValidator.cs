using System.Text.RegularExpressions;
using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Validates and normalises a <see cref="BrandProfile"/>. The primary colour is required and
/// must be a #RRGGBB hex; everything else is cleaned rather than rejected — invalid secondary/
/// accent colours are dropped, arrays are trimmed to their caps, and long text is truncated. The
/// only hard failure (→ 400) is a missing/invalid primary colour.
/// </summary>
public static class BrandProfileValidator
{
    private static readonly Regex HexColor = new("^#[0-9A-Fa-f]{6}$", RegexOptions.Compiled);

    private const int MaxToneOfVoice = 6;
    private const int MaxTextLength = 300;
    private const int MaxAvoid = 6;
    private const int MaxAvoidLength = 120;

    /// <summary>
    /// Validate + normalise. Returns true with the cleaned profile when the primary colour is a
    /// valid hex; otherwise false with the field errors (and a best-effort cleaned profile).
    /// </summary>
    public static bool TryValidate(
        BrandProfile? input,
        out BrandProfile clean,
        out IReadOnlyList<string> errors)
    {
        var problems = new List<string>();

        if (input is null)
        {
            clean = Empty();
            errors = ["Brand profile is required."];
            return false;
        }

        var primary = input.Colors?.Primary?.Trim() ?? string.Empty;
        if (!HexColor.IsMatch(primary))
            problems.Add("colors.primary must be a hex colour like #0055AA.");

        var secondary = NormalizeHex(input.Colors?.Secondary);
        var accents = (input.Colors?.Accents ?? [])
            .Select(NormalizeHex)
            .Where(c => c is not null)
            .Select(c => c!)
            .ToList();

        var tone = (input.ToneOfVoice ?? [])
            .Select(t => t?.Trim())
            .Where(t => !string.IsNullOrEmpty(t))
            .Select(t => t!)
            .Take(MaxToneOfVoice)
            .ToList();

        var avoid = (input.Avoid ?? [])
            .Select(a => a?.Trim())
            .Where(a => !string.IsNullOrEmpty(a))
            .Select(a => Truncate(a!, MaxAvoidLength))
            .Take(MaxAvoid)
            .ToList();

        clean = new BrandProfile(
            BrandName: string.IsNullOrWhiteSpace(input.BrandName) ? null : input.BrandName.Trim(),
            Colors: new BrandColors(primary, secondary, accents),
            Typography: new BrandTypography(
                PrimaryFont: string.IsNullOrWhiteSpace(input.Typography?.PrimaryFont)
                    ? null
                    : input.Typography.PrimaryFont.Trim(),
                StyleDescription: Truncate((input.Typography?.StyleDescription ?? string.Empty).Trim(), MaxTextLength)),
            ToneOfVoice: tone,
            ImageryStyle: Truncate((input.ImageryStyle ?? string.Empty).Trim(), MaxTextLength),
            Avoid: avoid);

        errors = problems;
        return problems.Count == 0;
    }

    /// <summary>Trim + validate a hex colour; returns the trimmed value or null when invalid/blank.</summary>
    private static string? NormalizeHex(string? value)
    {
        var trimmed = value?.Trim();
        return !string.IsNullOrEmpty(trimmed) && HexColor.IsMatch(trimmed) ? trimmed : null;
    }

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max];

    private static BrandProfile Empty() => new(
        BrandName: null,
        Colors: new BrandColors("#000000", null, []),
        Typography: new BrandTypography(null, string.Empty),
        ToneOfVoice: [],
        ImageryStyle: string.Empty,
        Avoid: []);
}
