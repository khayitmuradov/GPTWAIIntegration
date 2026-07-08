using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;

namespace GPTW.Plus.Api.Tests;

public class BrandProfileValidatorTests
{
    private static BrandProfile Make(
        string primary,
        string? secondary = null,
        IReadOnlyList<string>? accents = null,
        IReadOnlyList<string>? tone = null,
        string imagery = "",
        string styleDescription = "",
        IReadOnlyList<string>? avoid = null) =>
        new(
            BrandName: "Acme",
            Colors: new BrandColors(primary, secondary, accents ?? []),
            Typography: new BrandTypography(null, styleDescription),
            ToneOfVoice: tone ?? [],
            ImageryStyle: imagery,
            Avoid: avoid ?? []);

    [Fact]
    public void Accepts_ValidProfile()
    {
        var ok = BrandProfileValidator.TryValidate(
            Make("#0055AA", "#C8A24B", ["#112233"]),
            out var clean,
            out var errors);

        Assert.True(ok);
        Assert.Empty(errors);
        Assert.Equal("#0055AA", clean.Colors.Primary);
        Assert.Equal("#C8A24B", clean.Colors.Secondary);
        Assert.Equal(["#112233"], clean.Colors.Accents);
    }

    [Fact]
    public void Rejects_BadPrimaryHex()
    {
        var ok = BrandProfileValidator.TryValidate(Make("0055AA"), out _, out var errors);

        Assert.False(ok);
        Assert.NotEmpty(errors);
    }

    [Fact]
    public void Rejects_NullProfile()
    {
        var ok = BrandProfileValidator.TryValidate(null, out _, out var errors);

        Assert.False(ok);
        Assert.NotEmpty(errors);
    }

    [Fact]
    public void Drops_InvalidSecondaryAndAccents()
    {
        var ok = BrandProfileValidator.TryValidate(
            Make("#0055AA", "not-a-hex", ["#00FF00", "nope", "#ABCDEF"]),
            out var clean,
            out _);

        Assert.True(ok);
        Assert.Null(clean.Colors.Secondary);
        Assert.Equal(["#00FF00", "#ABCDEF"], clean.Colors.Accents);
    }

    [Fact]
    public void Trims_OversizedArraysAndText()
    {
        var tone = Enumerable.Range(1, 9).Select(i => $"tone{i}").ToList();
        var avoid = new List<string> { new string('x', 200) };
        avoid.AddRange(Enumerable.Range(1, 9).Select(i => $"rule {i}"));
        var longImagery = new string('y', 400);
        var longStyle = new string('z', 400);

        var ok = BrandProfileValidator.TryValidate(
            Make("#0055AA", tone: tone, imagery: longImagery, styleDescription: longStyle, avoid: avoid),
            out var clean,
            out _);

        Assert.True(ok);
        Assert.Equal(6, clean.ToneOfVoice.Count);
        Assert.Equal(6, clean.Avoid.Count);
        Assert.All(clean.Avoid, a => Assert.True(a.Length <= 120));
        Assert.Equal(120, clean.Avoid[0].Length); // the long rule was truncated
        Assert.Equal(300, clean.ImageryStyle.Length);
        Assert.Equal(300, clean.Typography.StyleDescription.Length);
    }
}
