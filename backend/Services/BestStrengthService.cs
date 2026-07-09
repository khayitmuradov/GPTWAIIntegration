using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Writes the Activate+ "Best Strength" post preview.
///
/// Like <see cref="PromptGenerationService"/>, this service does NOT talk to OpenAI directly —
/// it distils the request into a compact user prompt and hands it to the shared
/// <see cref="OpenAiTextService"/> (same client, key and model). No recalculation, no persistence.
/// </summary>
public sealed class BestStrengthService
{
    private readonly OpenAiTextService openAiText;

    public BestStrengthService(OpenAiTextService openAiText)
    {
        this.openAiText = openAiText;
    }

    public async Task<BestStrengthResponse> GenerateAsync(
        BestStrengthRequest request,
        CancellationToken ct)
    {
        var statementText = request.StatementText.Trim();
        var companyName = string.IsNullOrWhiteSpace(request.CompanyName)
            ? "the company"
            : request.CompanyName.Trim();

        var postCopy = await openAiText.GenerateBestStrengthPostAsync(
            BuildUserPrompt(statementText, request.ClientPct, request.BenchmarkPct, request.Delta, companyName),
            ct);

        return new BestStrengthResponse(postCopy, statementText, request.ClientPct);
    }

    /// <summary>
    /// The user prompt: the supplied facts, then the shape of the insight we want. Numbers are
    /// passed through exactly as calculated — nothing is invented or recomputed here.
    /// </summary>
    internal static string BuildUserPrompt(
        string statementText,
        int clientPct,
        int benchmarkPct,
        int delta,
        string companyName)
    {
        var comparison = delta >= 0 ? $"+{delta}pp above" : $"{Math.Abs(delta)}pp below";

        return
            $"""
            A company called {companyName} scored {clientPct}% favourable on the statement: '{statementText}'. This is their strongest result. The benchmark is {benchmarkPct}% ({comparison} sector average).

            Write a 3-4 sentence insight that:
            1. Calls out this as their genuine best strength with the specific % number
            2. Is honest about whether it beats the benchmark or not — don't sugarcoat it
            3. Recommends 1-2 specific social channels (LinkedIn, Instagram story, Instagram carousel, Facebook) and why each fits this result
            4. Sounds like advice from a smart consultant, not a congratulations card

            No generic praise. No 'keep up the great work'. Be direct and useful.
            """;
    }
}
