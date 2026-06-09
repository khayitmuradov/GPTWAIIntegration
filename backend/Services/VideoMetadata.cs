using System.Buffers.Binary;
using System.Text;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Minimal, dependency-free MP4/MOV metadata reader. Walks the ISO-BMFF box tree
/// (moov → trak → tkhd) to read the video track's display width/height, then infers
/// a coarse aspect ratio. Returns null/"unknown" for unsupported containers (e.g. WebM).
/// Good enough for the prototype; swap for FFprobe later if exact metadata is needed.
/// </summary>
public static class VideoMetadata
{
    public static (int? Width, int? Height) ReadDimensions(byte[] data)
    {
        try
        {
            return FindTrackDimensions(data, 0, data.Length);
        }
        catch
        {
            // Corrupt/unsupported container — fall back to "unknown".
            return (null, null);
        }
    }

    public static string InferAspectRatio(int? width, int? height)
    {
        if (width is null or <= 0 || height is null or <= 0)
            return "unknown";

        double ratio = (double)width.Value / height.Value;
        if (WithinTolerance(ratio, 1.0)) return "1:1";
        if (WithinTolerance(ratio, 16.0 / 9.0)) return "16:9";
        if (WithinTolerance(ratio, 9.0 / 16.0)) return "9:16";
        return "unknown";
    }

    private static bool WithinTolerance(double value, double target, double tolerance = 0.1)
        => Math.Abs(value - target) <= target * tolerance;

    // Scans moov/trak containers for a tkhd box with non-zero display dimensions.
    private static (int? Width, int? Height) FindTrackDimensions(byte[] data, int start, int end)
    {
        int pos = start;
        while (pos + 8 <= end)
        {
            long size = BinaryPrimitives.ReadUInt32BigEndian(data.AsSpan(pos, 4));
            string type = Encoding.ASCII.GetString(data, pos + 4, 4);
            int headerSize = 8;
            long boxEnd;

            if (size == 1)
            {
                if (pos + 16 > end) break;
                ulong large = BinaryPrimitives.ReadUInt64BigEndian(data.AsSpan(pos + 8, 8));
                headerSize = 16;
                boxEnd = pos + (long)large;
            }
            else if (size == 0)
            {
                boxEnd = end; // box extends to end of file
            }
            else
            {
                boxEnd = pos + size;
            }

            if (boxEnd <= pos || boxEnd > end) break; // corrupt box table

            int contentStart = pos + headerSize;

            if (type is "moov" or "trak")
            {
                var found = FindTrackDimensions(data, contentStart, (int)boxEnd);
                if (found is { Width: > 0, Height: > 0 })
                    return found;
            }
            else if (type == "tkhd" && boxEnd - 8 >= contentStart)
            {
                // width & height are the final two 32-bit 16.16 fixed-point values of tkhd.
                uint w = BinaryPrimitives.ReadUInt32BigEndian(data.AsSpan((int)boxEnd - 8, 4));
                uint h = BinaryPrimitives.ReadUInt32BigEndian(data.AsSpan((int)boxEnd - 4, 4));
                int width = (int)(w >> 16);
                int height = (int)(h >> 16);
                if (width > 0 && height > 0)
                    return (width, height);
            }

            pos = (int)boxEnd;
        }

        return (null, null);
    }
}
