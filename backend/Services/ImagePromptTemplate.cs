using System.Text;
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

    /// <summary>Six-bullet visual-style block per focus area (case-insensitive). Covers all 12
    /// FocusAreas-sheet categories, each with a distinct accent colour / mood; unmatched or null
    /// focus areas fall back to Fairness (should be rare). Look up with the *-stripped category.</summary>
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
        ["DEI"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Bright white background with violet and plum geometric accents",
            "* Premium, inclusive LinkedIn campaign aesthetic",
        ],
        ["Communication"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Clean white background with sky blue geometric accents",
            "* Premium, open LinkedIn campaign aesthetic",
        ],
        ["Engagement Index"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Warm white background with coral geometric accents",
            "* Premium, vibrant LinkedIn campaign aesthetic",
        ],
        ["Innovation By All Index"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Clean white background with emerald green geometric accents",
            "* Premium, forward-looking LinkedIn campaign aesthetic",
        ],
        ["Leadership Effectiveness Index"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Crisp white background with navy geometric accents",
            "* Premium, commanding LinkedIn campaign aesthetic",
        ],
        ["Values Index"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Soft white background with burgundy geometric accents",
            "* Premium, principled LinkedIn campaign aesthetic",
        ],
        ["Wellbeing Index"] =
        [
            SharedBullet1, SharedBullet2, SharedBullet3, SharedBullet4,
            "* Calm white background with sage green geometric accents",
            "* Premium, restorative LinkedIn campaign aesthetic",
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
    /// When <paramref name="brand"/> is supplied, the accent + closing bullets, a typography line
    /// and an avoid line come from the brand profile; when null, output is byte-identical to before.
    /// </summary>
    public static string Assemble(
        string? focusArea,
        PromptCopySlots slots,
        string? variantSeed = null,
        BrandProfile? brand = null)
    {
        // Categories from the FocusAreas sheet can carry a leading "*"/"**" marker — strip it
        // so "* Engagement Index" matches the "Engagement Index" key (and reads cleanly in copy).
        var focus = NormalizeFocusArea(focusArea);

        var focusAreaLower = string.IsNullOrWhiteSpace(focus) ? "fairness" : focus.ToLowerInvariant();

        var seed = FirstNonBlank(variantSeed, focus) ?? "fairness";
        var opener = Openers[StableHash(seed) % Openers.Length];

        var bullets = focus.Length > 0 && VisualStyleByFocusArea.TryGetValue(focus, out var block)
            ? block
            : DefaultVisualStyle;

        // No brand profile → unchanged behaviour (byte-identical to before).
        if (brand is null)
        {
            return string.Format(
                Skeleton,
                opener,
                slots.InsightSentence.Trim(),
                focusAreaLower,
                string.Join("\n", bullets),
                slots.Headline.Trim(),
                slots.SupportingMessage.Trim());
        }

        return AssembleWithBrand(opener, slots, focusAreaLower, bullets, brand);
    }

    /// <summary>Brand-aware assembly: brand colours drive the accent bullet, imageryStyle the
    /// closing bullet, plus optional typography + avoid lines. First four bullets are unchanged.</summary>
    private static string AssembleWithBrand(
        string opener,
        PromptCopySlots slots,
        string focusAreaLower,
        string[] baseBullets,
        BrandProfile brand)
    {
        var brandBullets = new List<string>(baseBullets.Take(4))
        {
            BrandAccentBullet(brand.Colors),
            BrandClosingBullet(brand.ImageryStyle, baseBullets[5]),
        };

        var sb = new StringBuilder();
        sb.Append(opener).Append('\n');
        sb.Append("Use the following employee survey insight as the central story:").Append('\n');
        sb.Append(slots.InsightSentence.Trim()).Append('\n');
        sb.Append($"Create an authentic employer branding campaign celebrating {focusAreaLower}, recognition, and employee value.").Append('\n');
        sb.Append("Visual style:").Append('\n');
        sb.Append(string.Join("\n", brandBullets)).Append('\n');
        sb.Append("Include elegant typography:").Append('\n');
        sb.Append(slots.Headline.Trim()).Append('\n');
        sb.Append("Supporting message:").Append('\n');
        sb.Append(slots.SupportingMessage.Trim()).Append('\n');

        var typography = brand.Typography?.StyleDescription?.Trim();
        if (!string.IsNullOrEmpty(typography))
            sb.Append($"Typography style: {typography}").Append('\n');

        var avoid = BrandAvoidLine(brand.Avoid);
        if (avoid is not null)
            sb.Append(avoid).Append('\n');

        sb.Append("Add a subtle Great Place To Work Certified badge.");
        return sb.ToString();
    }

    /// <summary>The brand-colour accent bullet: "* {name} and {name} brand-colour geometric accents (#hex[, #hex])".</summary>
    private static string BrandAccentBullet(BrandColors colors)
    {
        var primary = colors.Primary;
        var second = !string.IsNullOrWhiteSpace(colors.Secondary)
            ? colors.Secondary
            : colors.Accents?.FirstOrDefault();

        var names = ColorName(primary);
        var hexes = primary;
        if (!string.IsNullOrWhiteSpace(second))
        {
            names += $" and {ColorName(second)}";
            hexes += $", {second}";
        }

        return $"* {names} brand-colour geometric accents ({hexes})";
    }

    /// <summary>Closing bullet from imageryStyle (one line), or the focus-area closing line when empty.</summary>
    private static string BrandClosingBullet(string? imageryStyle, string focusAreaClosing)
    {
        var oneLine = OneLine(imageryStyle);
        return string.IsNullOrEmpty(oneLine) ? focusAreaClosing : $"* {oneLine}";
    }

    /// <summary>"Avoid: a; b" using the two shortest rules; null when there are none.</summary>
    private static string? BrandAvoidLine(IReadOnlyList<string>? avoid)
    {
        if (avoid is null || avoid.Count == 0) return null;
        var items = avoid
            .Where(a => !string.IsNullOrWhiteSpace(a))
            .Select(a => a.Trim())
            .OrderBy(a => a.Length)
            .Take(2)
            .ToList();
        return items.Count == 0 ? null : "Avoid: " + string.Join("; ", items);
    }

    /// <summary>Collapse to a single line and cap at ~120 chars for a bullet.</summary>
    private static string OneLine(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var collapsed = string.Join(" ", text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return collapsed.Length <= 120 ? collapsed : collapsed[..120].TrimEnd();
    }

    // A small named palette; hex colours map to the nearest name for the accent bullet.
    private static readonly (string Name, int R, int G, int B)[] NamedColors =
    [
        ("red", 204, 0, 0), ("orange", 230, 126, 34), ("gold", 212, 160, 23),
        ("yellow", 241, 196, 15), ("green", 39, 174, 96), ("teal", 26, 188, 156),
        ("blue", 41, 128, 185), ("navy", 20, 40, 90), ("purple", 142, 68, 173),
        ("violet", 127, 63, 152), ("pink", 231, 76, 140), ("brown", 120, 66, 18),
        ("black", 20, 20, 20), ("white", 245, 245, 245), ("grey", 127, 127, 127),
        ("silver", 192, 192, 192), ("charcoal", 54, 58, 64),
    ];

    /// <summary>Nearest plain-English colour name for a #RRGGBB hex; falls back to "brand".</summary>
    private static string ColorName(string? hex)
    {
        if (string.IsNullOrWhiteSpace(hex) || hex.Length != 7 || hex[0] != '#')
            return "brand";
        if (!int.TryParse(hex.AsSpan(1, 2), System.Globalization.NumberStyles.HexNumber, null, out var r)
            || !int.TryParse(hex.AsSpan(3, 2), System.Globalization.NumberStyles.HexNumber, null, out var g)
            || !int.TryParse(hex.AsSpan(5, 2), System.Globalization.NumberStyles.HexNumber, null, out var b))
            return "brand";

        var best = NamedColors[0];
        var bestDist = int.MaxValue;
        foreach (var c in NamedColors)
        {
            var dist = (c.R - r) * (c.R - r) + (c.G - g) * (c.G - g) + (c.B - b) * (c.B - b);
            if (dist < bestDist)
            {
                bestDist = dist;
                best = c;
            }
        }
        return best.Name;
    }

    /// <summary>Strip a leading "*"/"**" sheet marker and surrounding whitespace; null → "".</summary>
    private static string NormalizeFocusArea(string? focusArea) =>
        focusArea?.Trim().TrimStart('*').Trim() ?? string.Empty;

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
