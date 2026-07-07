using System.Text;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace GPTW.Plus.Api.Services;

/// <summary>
/// Extracts raw selectable text (in reading order) from a PDF using PdfPig.
///
/// Phase 2 MVP: no OCR and no content understanding. An image-only / scanned PDF
/// has no selectable text, so <see cref="Extract"/> returns an empty string — the
/// caller turns that into a clear 400.
/// </summary>
public sealed class PdfTextExtractor
{
    /// <summary>
    /// The PDF's selectable text in reading order, or an empty string when the PDF
    /// has no extractable text. Throws if the bytes are not a readable PDF.
    /// </summary>
    public string Extract(byte[] pdfBytes)
    {
        using var document = PdfDocument.Open(pdfBytes);
        var builder = new StringBuilder();

        foreach (var page in document.GetPages())
        {
            var pageText = ContentOrderTextExtractor.GetText(page);
            if (!string.IsNullOrWhiteSpace(pageText))
            {
                builder.AppendLine(pageText.Trim());
                builder.AppendLine();
            }
        }

        return builder.ToString().Trim();
    }
}
