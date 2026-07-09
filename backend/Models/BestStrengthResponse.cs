namespace GPTW.Plus.Api.Models;

/// <summary>The AI-written post copy, echoed with the statement + score it celebrates.</summary>
public sealed record BestStrengthResponse(
    string PostCopy,
    string StatementText,
    int ClientPct);
