using GPTW.Plus.Api.Services;

namespace GPTW.Plus.Api.Tests;

public class BestStrengthServiceTests
{
    [Fact]
    public void BuildUserPrompt_PositiveDelta_StatesAboveSectorAverage()
    {
        var prompt = BestStrengthService.BuildUserPrompt(
            "People here are treated fairly", clientPct: 91, benchmarkPct: 75, delta: 16, companyName: "Acme Corp");

        Assert.Contains("A company called Acme Corp scored 91% favourable", prompt);
        Assert.Contains("on the statement: 'People here are treated fairly'", prompt);
        Assert.Contains("The benchmark is 75% (+16pp above sector average).", prompt);
        Assert.Contains("This is their strongest result.", prompt);
    }

    [Fact]
    public void BuildUserPrompt_NegativeDelta_StatesBelowSectorAverage()
    {
        var prompt = BestStrengthService.BuildUserPrompt("A safe place to work", 58, 75, -17, "Acme Corp");

        Assert.Contains("The benchmark is 75% (17pp below sector average).", prompt);
        Assert.DoesNotContain("above sector average", prompt);
    }

    [Fact]
    public void BuildUserPrompt_ZeroDelta_TreatedAsAtOrAbove()
    {
        var prompt = BestStrengthService.BuildUserPrompt("A safe place to work", 75, 75, 0, "Acme Corp");

        Assert.Contains("The benchmark is 75% (+0pp above sector average).", prompt);
    }

    [Fact]
    public void BuildUserPrompt_AsksForTheInsightShape()
    {
        var prompt = BestStrengthService.BuildUserPrompt("A safe place to work", 88, 80, 8, "Acme Corp");

        Assert.Contains("Write a 3-4 sentence insight", prompt);
        Assert.Contains("don't sugarcoat it", prompt);
        Assert.Contains("Recommends 1-2 specific social channels", prompt);
        Assert.Contains("not a congratulations card", prompt);
        Assert.Contains("No generic praise.", prompt);
    }
}
