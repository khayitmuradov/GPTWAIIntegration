namespace GPTW.Plus.Api.Models;

/// <summary>
/// The company's single strongest statement, sent from Activate+ so the model can write a
/// short celebratory post about it. All numbers are passed through from the calculated
/// StatementScore — nothing is recomputed server-side.
/// </summary>
public sealed record BestStrengthRequest(
    string StatementText,
    int ClientPct,
    int BenchmarkPct,
    int Delta,
    string CompanyName);
