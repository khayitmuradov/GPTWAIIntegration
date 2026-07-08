using GPTW.Plus.Api.Models;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// The fixed image-generation prompt skeleton — the SINGLE place its wording lives. The
/// model only fills the three copy slots (see <see cref="PromptCopySlots"/>); this class
/// interpolates them into the premium employer-branding template deterministically.
///
/// Two parts of the skeleton vary so posts don't read as copy-paste, WITHOUT introducing
/// randomness: the opening line rotates by a stable hash of the post, and the visual-style
/// bullet block is chosen by focus area. Same input → same output, every time.
/// </summary>
public static class ImagePromptTemplate
{
    /// <summary>Opening lines; one is picked per post by a stable hash (never Random).</summary>
    private static readonly string[] Openers =
    [
        "Create a premium LinkedIn social media image for a Great Place To Work® Certified company.",
        "Generate a striking LinkedIn social media image for a Great Place To Work® Certified company.",
        "Design a premium LinkedIn social media image for a Great Place To Work® Certified company.",
        "Make a polished LinkedIn social media image for a Great Place To Work® Certified company.",
    ];

    // The first four visual-style bullets are shared by every block; only the accent-colour
    // line and the closing aesthetic line vary per focus area.
    private const string SharedBullet1 = "* Diverse employees collaborating naturally in a bright modern workplace";
    private const string SharedBullet2 = "* Warm, optimistic, trustworthy atmosphere";
    private const string SharedBullet3 = "* Editorial-quality corporate photography";
    private const string SharedBullet4 = "* Great Place To Work inspired design language";

    /// <summary>Six-bullet visual-style block per focus area (case-insensitive). Each has a
    /// distinct accent colour / mood; unknown focus areas fall back to Fairness.</summary>
    private static readonly Dictionary<string, string[]> VisualStyleByFocusArea = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Fairness"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* White background with bold red geometric accents",
            "* Premium LinkedIn campaign aesthetic",
        ],
        ["Pride"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Warm white background with gold geometric accents",
            "* Premium, celebratory LinkedIn campaign aesthetic",
        ],
        ["Camaraderie"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Clean white background with deep blue geometric accents",
            "* Premium, energetic LinkedIn campaign aesthetic",
        ],
        ["Respect"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Soft white background with teal geometric accents",
            "* Premium, refined LinkedIn campaign aesthetic",
        ],
        ["Credibility"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Clean white background with charcoal and silver geometric accents",
            "* Premium, authoritative LinkedIn campaign aesthetic",
        ],
    };

    private static readonly string[] DefaultVisualStyle = VisualStyleByFocusArea["Fairness"];

    /// <summary>
    /// The skeleton around the varying parts. {0} opener, {1} insightSentence, {2} focusAreaLower,
    /// {3} visual-style bullet block, {4} headline, {5} supportingMessage.
    /// </summary>
    private const string Skeleton =
        """
        {0}
        Use the following employee survey insight as the central story:
        {1}
        Create an authentic employer branding campaign celebrating {2}, recognition, and employee value.
        Visual style:
        {3}
        Include elegant typography:
        {4}
        Supporting message:
        {5}
        Add a subtle Great Place To Work Certified badge.
        """;

    /// <summary>
    /// Interpolate the slots into the skeleton. The opener is chosen deterministically from
    /// <paramref name="variantSeed"/> (falling back to the focus area); the visual-style block
    /// is chosen by focus area. Focus area is lower-cased in the copy; blank falls back to "fairness".
    /// </summary>
    public static string Assemble(string? focusArea, PromptCopySlots slots, string? variantSeed = null)
    {
        var focusAreaLower = string.IsNullOrWhiteSpace(focusArea)
            ? "fairness"
            : focusArea.Trim().ToLowerInvariant();

        var seed = FirstNonBlank(variantSeed, focusArea) ?? "fairness";
        var opener = Openers[StableHash(seed) % Openers.Length];

        var bullets = focusArea is not null && VisualStyleByFocusArea.TryGetValue(focusArea.Trim(), out var block)
            ? block
            : DefaultVisualStyle;

        return string.Format(
            Skeleton,
            opener,
            slots.InsightSentence.Trim(),
            focusAreaLower,
            string.Join("\n", bullets),
            slots.Headline.Trim(),
            slots.SupportingMessage.Trim());
    }

    private static string? FirstNonBlank(string? a, string? b)
    {
        if (!string.IsNullOrWhiteSpace(a)) return a.Trim();
        if (!string.IsNullOrWhiteSpace(b)) return b.Trim();
        return null;
    }

    /// <summary>
    /// FNV-1a 32-bit hash. Deterministic across processes (unlike string.GetHashCode(), which is
    /// randomised per run) so the chosen opener is reproducible for the fallback path and tests.
    /// </summary>
    private static int StableHash(string value)
    {
        unchecked
        {
            const uint offsetBasis = 2166136261;
            const uint prime = 16777619;
            var hash = offsetBasis;
            foreach (var c in value)
            {
                hash ^= c;
                hash *= prime;
            }
            return (int)(hash & 0x7fffffff);
        }
    }
}
