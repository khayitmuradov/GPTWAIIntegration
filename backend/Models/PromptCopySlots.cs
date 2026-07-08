namespace GPTW.Plus.Api.Models;

/// <summary>
/// The three short copy fragments the model fills. C# owns the surrounding image-prompt
/// skeleton (see <see cref="Services.ImagePromptTemplate"/>); the model only supplies these.
/// </summary>
public sealed record PromptCopySlots(
    string Headline,
    string InsightSentence,
    string SupportingMessage);
