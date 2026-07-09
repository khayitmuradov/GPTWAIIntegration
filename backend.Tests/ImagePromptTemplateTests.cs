using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;

namespace GPTW.Plus.Api.Tests;

public class ImagePromptTemplateTests
{
    // The four shared bullets present in EVERY visual-style block, regardless of variant.
    private static readonly string[] SharedVisualStyleBullets =
    [
        "* Diverse employees collaborating naturally in a bright modern workplace",
        "* Warm, optimistic, trustworthy atmosphere",
        "* Editorial-quality corporate photography",
        "* Great Place To Work inspired design language",
    ];

    // The opener rotation lives in the template; mirrored here to assert membership.
    private static readonly string[] KnownOpeners =
    [
        "Create a premium LinkedIn social media image for a Great Place To Work® Certified company.",
        "Generate a striking LinkedIn social media image for a Great Place To Work® Certified company.",
        "Design a premium LinkedIn social media image for a Great Place To Work® Certified company.",
        "Make a polished LinkedIn social media image for a Great Place To Work® Certified company.",
    ];

    private static PromptCopySlots BenchmarkSlots() => new(
        Headline: "Fairness Matters.",
        InsightSentence:
            "59% of employees feel they receive a fair share of the profits made by the " +
            "organisation, 16 percentage points above the UK Best Workplaces benchmark (43%).",
        SupportingMessage:
            "59% of our people feel fairly rewarded for their work — 16 points above the " +
            "UK Best Workplaces benchmark.");

    private static string FirstLine(string prompt) => prompt.Split('\n')[0].TrimEnd('\r');

    private static int BulletCount(string prompt) =>
        prompt.Split('\n').Count(line => line.TrimEnd('\r').StartsWith("* ", StringComparison.Ordinal));

    /// <summary>The six visual-style bullet lines, joined — the block chosen for this prompt.</summary>
    private static string ExtractBulletBlock(string prompt) =>
        string.Join(
            "\n",
            prompt.Split('\n')
                .Select(line => line.TrimEnd('\r'))
                .Where(line => line.StartsWith("* ", StringComparison.Ordinal)));

    // All 12 FocusAreas-sheet categories.
    private static readonly string[] AllCategories =
    [
        "Fairness", "Pride", "Camaraderie", "Respect", "Credibility", "DEI", "Communication",
        "Engagement Index", "Innovation By All Index", "Leadership Effectiveness Index",
        "Values Index", "Wellbeing Index",
    ];

    [Fact]
    public void Assemble_IsDeterministic_ForTheSameStatement()
    {
        var slots = BenchmarkSlots();

        var first = ImagePromptTemplate.Assemble("Fairness", slots, variantSeed: "feel fairly rewarded");
        var second = ImagePromptTemplate.Assemble("Fairness", slots, variantSeed: "feel fairly rewarded");

        Assert.Equal(first, second);                       // same input → identical output
        Assert.Equal(FirstLine(first), FirstLine(second)); // same opener specifically
        Assert.Contains(FirstLine(first), KnownOpeners);
    }

    [Fact]
    public void Assemble_DifferentStatements_ProduceMoreThanOneOpener()
    {
        var slots = BenchmarkSlots();

        // Across many seeds the rotation must land on more than one opener (proves it's
        // seed-driven, not fixed), and every opener is a known one.
        var openers = Enumerable.Range(0, 16)
            .Select(i => FirstLine(ImagePromptTemplate.Assemble("Fairness", slots, variantSeed: $"statement-{i}")))
            .ToList();

        Assert.All(openers, o => Assert.Contains(o, KnownOpeners));
        Assert.True(openers.Distinct().Count() > 1, "expected the opener to vary across seeds");
    }

    [Fact]
    public void Assemble_VisualStyleBlock_VariesByFocusArea()
    {
        var slots = BenchmarkSlots();

        var fairness = ImagePromptTemplate.Assemble("Fairness", slots);
        var pride = ImagePromptTemplate.Assemble("Pride", slots);
        var camaraderie = ImagePromptTemplate.Assemble("Camaraderie", slots);

        Assert.Contains("bold red geometric accents", fairness);
        Assert.Contains("gold geometric accents", pride);
        Assert.Contains("deep blue geometric accents", camaraderie);

        // Different focus areas → different bullet blocks.
        Assert.DoesNotContain("gold geometric accents", fairness);
        Assert.DoesNotContain("bold red geometric accents", pride);
    }

    [Fact]
    public void Assemble_AllTwelveCategories_ResolveToTwelveDistinctBlocks()
    {
        var slots = BenchmarkSlots();
        var defaultBlock = ExtractBulletBlock(ImagePromptTemplate.Assemble("Fairness", slots));

        var blocks = AllCategories
            .Select(c => ExtractBulletBlock(ImagePromptTemplate.Assemble(c, slots)))
            .ToList();

        // Twelve categories → twelve distinct bullet blocks (no accidental duplicate text).
        Assert.Equal(12, blocks.Count);
        Assert.Equal(12, blocks.Distinct().Count());

        // Every non-Fairness category has its OWN block (not the default fallback).
        foreach (var category in AllCategories.Where(c => c != "Fairness"))
        {
            var block = ExtractBulletBlock(ImagePromptTemplate.Assemble(category, slots));
            Assert.NotEqual(defaultBlock, block);
        }
    }

    [Theory]
    [InlineData("* Engagement Index", "Engagement Index")]
    [InlineData("**Communication", "Communication")]
    [InlineData("  ** Wellbeing Index ", "Wellbeing Index")]
    public void Assemble_StripsSheetMarkerPrefix_BeforeLookup(string prefixed, string plain)
    {
        var slots = BenchmarkSlots();
        var defaultBlock = ExtractBulletBlock(ImagePromptTemplate.Assemble("Fairness", slots));

        var prefixedBlock = ExtractBulletBlock(ImagePromptTemplate.Assemble(prefixed, slots));
        var plainBlock = ExtractBulletBlock(ImagePromptTemplate.Assemble(plain, slots));

        // The prefixed category resolves to the same (non-default) block as the plain one.
        Assert.Equal(plainBlock, prefixedBlock);
        Assert.NotEqual(defaultBlock, prefixedBlock);
    }

    [Fact]
    public void Assemble_UnknownFocusArea_FallsBackToDefaultVisualStyle()
    {
        var slots = BenchmarkSlots();

        var unknown = ImagePromptTemplate.Assemble("Wellbeing", slots);
        var nullFocus = ImagePromptTemplate.Assemble(null, slots);

        // Default block is the Fairness block (bold red accents).
        Assert.Contains("bold red geometric accents", unknown);
        Assert.Contains("bold red geometric accents", nullFocus);
    }

    [Theory]
    [InlineData("Fairness")]
    [InlineData("Pride")]
    [InlineData("Camaraderie")]
    [InlineData("Respect")]
    [InlineData("Credibility")]
    [InlineData("Wellbeing")] // unknown → default
    [InlineData(null)]
    public void Assemble_AlwaysHasSixBullets_AndKeepsInjectedNumbers(string? focusArea)
    {
        var slots = BenchmarkSlots();

        var prompt = ImagePromptTemplate.Assemble(focusArea, slots, variantSeed: "some statement text");

        // Exactly six visual-style bullets, whichever variant was picked.
        Assert.Equal(6, BulletCount(prompt));

        // The four shared bullets are always present.
        foreach (var bullet in SharedVisualStyleBullets)
            Assert.Contains(bullet, prompt);

        // Every injected number survives.
        Assert.Contains("59%", prompt);
        Assert.Contains("16 percentage points", prompt);
        Assert.Contains("(43%)", prompt);

        // The copy slots are interpolated.
        Assert.Contains(slots.Headline, prompt);
        Assert.Contains(slots.InsightSentence, prompt);
        Assert.Contains(slots.SupportingMessage, prompt);
    }

    [Fact]
    public void Assemble_BlankFocusArea_FallsBackToFairnessInCopy()
    {
        var slots = new PromptCopySlots("Fairness Matters.", "78% of employees agree.", "78% of our people agree.");

        var prompt = ImagePromptTemplate.Assemble(null, slots);

        Assert.Contains("celebrating fairness, recognition, and employee value.", prompt);
    }

    // ---- Brand profile overrides ----

    private static BrandProfile Brand(
        string primary = "#0055AA",
        string? secondary = "#C8A24B",
        string imagery = "Candid natural-light photography, soft grading",
        string style = "clean geometric sans-serif",
        IReadOnlyList<string>? avoid = null) =>
        new(
            BrandName: "Acme",
            Colors: new BrandColors(primary, secondary, []),
            Typography: new BrandTypography(null, style),
            ToneOfVoice: ["warm"],
            ImageryStyle: imagery,
            Avoid: avoid ?? ["never place the logo on busy backgrounds", "avoid clip-art"]);

    [Fact]
    public void Assemble_WithBrand_UsesBrandColours_AndDropsFocusAccentLine()
    {
        var prompt = ImagePromptTemplate.Assemble("Fairness", BenchmarkSlots(), variantSeed: "s", brand: Brand());

        Assert.Contains("blue and gold brand-colour geometric accents (#0055AA, #C8A24B)", prompt);
        Assert.Contains("#0055AA", prompt);
        // The focus-area accent + closing lines are replaced by the brand ones.
        Assert.DoesNotContain("* White background with bold red geometric accents", prompt);
        Assert.DoesNotContain("* Premium LinkedIn campaign aesthetic", prompt);
    }

    [Fact]
    public void Assemble_WithBrand_AddsTypographyAndAvoidLines_BeforeBadge()
    {
        var prompt = ImagePromptTemplate.Assemble("Fairness", BenchmarkSlots(), variantSeed: "s", brand: Brand());

        Assert.Contains("Typography style: clean geometric sans-serif", prompt);
        // Two shortest avoid rules, shortest first.
        Assert.Contains("Avoid: avoid clip-art; never place the logo on busy backgrounds", prompt);
        Assert.True(
            prompt.IndexOf("Avoid:", StringComparison.Ordinal)
                < prompt.IndexOf("Add a subtle Great Place To Work Certified badge.", StringComparison.Ordinal),
            "Avoid line must come before the badge line");
    }

    [Fact]
    public void Assemble_WithBrand_ClosingBulletFromImagery()
    {
        var prompt = ImagePromptTemplate.Assemble("Fairness", BenchmarkSlots(), variantSeed: "s", brand: Brand());

        Assert.Contains("* Candid natural-light photography, soft grading", prompt);
    }

    [Fact]
    public void Assemble_WithBrand_EmptyImagery_KeepsFocusAreaClosingBullet()
    {
        var brand = Brand(imagery: "");

        var prompt = ImagePromptTemplate.Assemble("Fairness", BenchmarkSlots(), variantSeed: "s", brand: brand);

        Assert.Contains("* Premium LinkedIn campaign aesthetic", prompt);
    }

    [Fact]
    public void Assemble_WithBrand_StillHasSixBullets_AndKeepsNumbers()
    {
        var prompt = ImagePromptTemplate.Assemble("Fairness", BenchmarkSlots(), variantSeed: "s", brand: Brand());

        Assert.Equal(6, BulletCount(prompt));
        Assert.Contains("59%", prompt);
        Assert.Contains("16 percentage points", prompt);
        Assert.Contains("(43%)", prompt);
    }

    [Fact]
    public void Assemble_NoBrand_RegressionPin_NonOpenerContentIsExact()
    {
        var slots = BenchmarkSlots();
        var prompt = ImagePromptTemplate.Assemble("Fairness", slots, variantSeed: "seed");

        // The opener rotates (covered elsewhere); pin every other byte of the output.
        var lines = prompt.Replace("\r\n", "\n").Split('\n');
        Assert.Contains(lines[0], KnownOpeners);
        var rest = string.Join("\n", lines.Skip(1));

        var expected = string.Join("\n", new[]
        {
            "Use the following employee survey insight as the central story:",
            slots.InsightSentence,
            "Create an authentic employer branding campaign celebrating fairness, recognition, and employee value.",
            "Visual style:",
            "* Diverse employees collaborating naturally in a bright modern workplace",
            "* Warm, optimistic, trustworthy atmosphere",
            "* Editorial-quality corporate photography",
            "* Great Place To Work inspired design language",
            "* White background with bold red geometric accents",
            "* Premium LinkedIn campaign aesthetic",
            "Include elegant typography:",
            slots.Headline,
            "Supporting message:",
            slots.SupportingMessage,
            "Add a subtle Great Place To Work Certified badge.",
        });

        Assert.Equal(expected, rest);
        // Brand-only markers never appear without a brand profile.
        Assert.DoesNotContain("Typography style:", prompt);
        Assert.DoesNotContain("Avoid:", prompt);
        Assert.DoesNotContain("brand-colour", prompt);
    }
}
