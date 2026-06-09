namespace GPTW.Plus.Api.Models;

/// <summary>
/// Sora's supported pixel sizes. 720p (1280x720 / 720x1280) runs on sora-2;
/// 1080p (1920x1080 / 1080x1920) requires sora-2-pro. Helpers snap arbitrary input
/// to a supported size and derive the matching aspect ratio for Veo / display.
/// </summary>
public static class VideoSizes
{
    public static readonly string[] Supported =
        ["1280x720", "720x1280", "1920x1080", "1080x1920"];

    /// <summary>Return the requested size if supported, otherwise the nearest by orientation.</summary>
    public static string Snap(string? size)
    {
        if (!string.IsNullOrWhiteSpace(size) && Array.Exists(Supported, s => s == size))
            return size!;

        var (w, h) = Parse(size);
        return h > w ? "720x1280" : "1280x720";
    }

    /// <summary>"16:9" for landscape (incl. square fallback), "9:16" for portrait.</summary>
    public static string AspectFor(string? size)
    {
        var (w, h) = Parse(size);
        return h > w ? "9:16" : "16:9";
    }

    /// <summary>720p size that matches a detected/requested aspect (used when preserving the source ratio).</summary>
    public static string SizeForAspect(string? aspect) =>
        string.Equals(aspect, "9:16", StringComparison.Ordinal) ? "720x1280" : "1280x720";

    public static bool Is1080p(string size) => size is "1920x1080" or "1080x1920";

    private static (int W, int H) Parse(string? size)
    {
        if (!string.IsNullOrWhiteSpace(size))
        {
            var parts = size.Split('x');
            if (parts.Length == 2 && int.TryParse(parts[0], out var w) && int.TryParse(parts[1], out var h) && w > 0 && h > 0)
                return (w, h);
        }
        return (1280, 720);
    }
}
