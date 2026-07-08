using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// The fixed image-generation prompt skeleton — the SINGLE place its wording lives. The
/// model only fills the three copy slots (see <see cref="PromptCopySlots"/>); this class
/// interpolates them into the premium employer-branding template deterministically.
/// </summary>
public static class ImagePromptTemplate
{
    /// <summary>
    /// The skeleton. {0} insightSentence, {1} focusAreaLower, {2} headline, {3} supportingMessage.
    /// The six visual-style bullets are fixed here and never come from the model.
    /// </summary>
    private const string Skeleton =
        """
        Create a premium LinkedIn social media image for a Great Place To Work® Certified company.
        Use the following employee survey insight as the central story:
        {0}
        Create an authentic employer branding campaign celebrating {1}, recognition, and employee value.
        Visual style:
        * Diverse employees collaborating naturally in a bright modern workplace
        * Warm, optimistic, trustworthy atmosphere
        * Editorial-quality corporate photography
        * Great Place To Work inspired design language
        * White background with bold red geometric accents
        * Premium LinkedIn campaign aesthetic
        Include elegant typography:
        {2}
        Supporting message:
        {3}
        Add a subtle Great Place To Work Certified badge.
        """;

    /// <summary>Interpolate the slots into the skeleton. Focus area is lower-cased; blank falls back to "fairness".</summary>
    public static string Assemble(string? focusArea, PromptCopySlots slots)
    {
        var focusAreaLower = string.IsNullOrWhiteSpace(focusArea)
            ? "fairness"
            : focusArea.Trim().ToLowerInvariant();

        return string.Format(
            Skeleton,
            slots.InsightSentence.Trim(),
            focusAreaLower,
            slots.Headline.Trim(),
            slots.SupportingMessage.Trim());
    }
}
