using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;

namespace GPTW.Plus.Api.Tests;

public class ImagePromptTemplateTests
{
    private static readonly string[] FixedVisualStyleBullets =
    [
        "* Diverse employees collaborating naturally in a bright modern workplace",
        "* Warm, optimistic, trustworthy atmosphere",
        "* Editorial-quality corporate photography",
        "* Great Place To Work inspired design language",
        "* White background with bold red geometric accents",
        "* Premium LinkedIn campaign aesthetic",
    ];

    [Fact]
    public void Assemble_ContainsInjectedNumbers_AndAllSixVisualStyleBullets()
    {
        var slots = new PromptCopySlots(
            Headline: "Fairness Matters.",
            InsightSentence:
                "59% of employees feel they receive a fair share of the profits made by the " +
                "organisation, 16 percentage points above the UK Best Workplaces benchmark (43%).",
            SupportingMessage:
                "59% of our people feel fairly rewarded for their work — 16 points above the " +
                "UK Best Workplaces benchmark.");

        var prompt = ImagePromptTemplate.Assemble("fairness", slots);

        // Every injected number survives into the assembled prompt.
        Assert.Contains("59%", prompt);
        Assert.Contains("16 percentage points", prompt);
        Assert.Contains("(43%)", prompt);

        // The three copy slots are interpolated.
        Assert.Contains(slots.Headline, prompt);
        Assert.Contains(slots.InsightSentence, prompt);
        Assert.Contains(slots.SupportingMessage, prompt);
        Assert.Contains("celebrating fairness, recognition, and employee value.", prompt);

        // All six fixed visual-style bullets are present, verbatim.
        foreach (var bullet in FixedVisualStyleBullets)
            Assert.Contains(bullet, prompt);
    }

    [Fact]
    public void Assemble_BlankFocusArea_FallsBackToFairness()
    {
        var slots = new PromptCopySlots("Fairness Matters.", "78% of employees agree.", "78% of our people agree.");

        var prompt = ImagePromptTemplate.Assemble(null, slots);

        Assert.Contains("celebrating fairness, recognition, and employee value.", prompt);
    }
}
