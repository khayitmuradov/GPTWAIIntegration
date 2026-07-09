using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;

namespace GPTW.Plus.Api.Tests;

public class PromptGenerationServiceTests
{
    // ---- Validator: rejects copy missing the delta, accepts correct copy ----

    [Fact]
    public void Validate_RejectsCopyMissingTheDelta()
    {
        var facts = BenchmarkFacts();
        var slots = new PromptCopySlots(
            Headline: "Fairness Matters.",
            // Missing the delta phrase and the bracketed benchmark %.
            InsightSentence: "59% of employees feel fairly rewarded for their work.",
            SupportingMessage: "59% of our people feel fairly rewarded for their work.");

        var reasons = PromptGenerationService.Validate(slots, facts);

        Assert.NotEmpty(reasons);
    }

    [Fact]
    public void Validate_AcceptsCorrectCopy()
    {
        var facts = BenchmarkFacts();
        var slots = new PromptCopySlots(
            Headline: "Fairness Matters.",
            InsightSentence:
                "59% of employees feel fairly rewarded for their work, 16 percentage points " +
                "above the UK Best Workplaces benchmark (43%).",
            SupportingMessage:
                "59% of our people feel fairly rewarded — 16 points above the UK Best Workplaces benchmark.");

        var reasons = PromptGenerationService.Validate(slots, facts);

        Assert.Empty(reasons);
    }

    [Fact]
    public void Validate_RejectsUnsuppliedNumber()
    {
        var facts = BenchmarkFacts();
        var slots = new PromptCopySlots(
            Headline: "Fairness Matters.",
            InsightSentence:
                "59% of employees feel fairly rewarded, 16 percentage points above the UK Best " +
                "Workplaces benchmark (43%) since 2021.", // 2021 was never supplied
            SupportingMessage:
                "59% of our people feel fairly rewarded — 16 points above the UK Best Workplaces benchmark.");

        var reasons = PromptGenerationService.Validate(slots, facts);

        Assert.Contains(reasons, r => r.Contains("2021"));
    }

    // ---- Fallback copy passes its own validator ----

    [Fact]
    public void FallbackCopy_WithBenchmark_PassesValidator()
    {
        var facts = BenchmarkFacts();

        var fallback = PromptGenerationService.BuildFallbackSlots(facts);
        var reasons = PromptGenerationService.Validate(fallback, facts);

        Assert.Empty(reasons);
    }

    [Fact]
    public void FallbackCopy_DimensionLevel_PassesValidator()
    {
        var facts = DimensionFacts();

        var fallback = PromptGenerationService.BuildFallbackSlots(facts);
        var reasons = PromptGenerationService.Validate(fallback, facts);

        Assert.Empty(reasons);
    }

    // ---- Benchmark line: suppressed at deltaPp = 2, present at deltaPp = 3 ----

    [Fact]
    public void FactsMessage_SuppressesBenchmark_WhenDeltaIsTwo()
    {
        var message = FactsMessageForDelta(2);

        Assert.Contains("Include benchmark comparison: no", message);
        Assert.DoesNotContain("Delta:", message);
        Assert.DoesNotContain("Benchmark (", message);
    }

    [Fact]
    public void FactsMessage_IncludesBenchmark_WhenDeltaIsThree()
    {
        var message = FactsMessageForDelta(3);

        Assert.Contains("Include benchmark comparison: yes", message);
        Assert.Contains("Delta: 3pp", message);
        Assert.Contains("Benchmark (UK Best Workplaces): ", message);
    }

    // ---- Helpers ----

    private static string FactsMessageForDelta(int delta)
    {
        var context = new ActivatePlusPromptContext(
            Company: "Acme Corp",
            BenchmarkName: "UK Best Workplaces",
            SelectedStatement: new PromptSelectedStatement("Feel fairly rewarded", 59, 59 - delta, delta),
            DimensionScore: 60,
            DimensionName: "Fairness",
            ComparisonText: $"+{delta}pp above sector average",
            Suggestion: new PromptSuggestion("Highlight fairness at work", "Fairness"));

        var request = new PromptGenerationRequest(context, []);
        var facts = PromptGenerationService.BuildFacts(request);
        return PromptGenerationService.BuildFactsMessage(facts);
    }

    private static PromptGenerationService.PromptFacts BenchmarkFacts() => new(
        Company: "Acme Corp",
        FocusArea: "Fairness",
        StatementText: "feel fairly rewarded for their work",
        ClientPct: 59,
        BenchmarkPct: 43,
        DeltaPp: 16,
        BenchmarkName: "UK Best Workplaces",
        IncludeBenchmark: true,
        Tone: "professional",
        Audience: "employees",
        Channel: "LinkedIn",
        Goal: "celebrate strengths");

    private static PromptGenerationService.PromptFacts DimensionFacts() => new(
        Company: "Acme Corp",
        FocusArea: "Fairness",
        StatementText: null,
        ClientPct: 78,
        BenchmarkPct: null,
        DeltaPp: null,
        BenchmarkName: "sector benchmark",
        IncludeBenchmark: false,
        Tone: "professional",
        Audience: "employees",
        Channel: "LinkedIn",
        Goal: "celebrate strengths");
}
