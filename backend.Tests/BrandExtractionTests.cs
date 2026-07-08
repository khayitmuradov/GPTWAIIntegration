using System.Net;
using System.Text;
using System.Text.Json;
using GPTW.Plus.Api.Models;
using GPTW.Plus.Api.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace GPTW.Plus.Api.Tests;

public class BrandExtractionTests
{
    private const string ValidBrandJson =
        """
        {
          "brandName": "Acme",
          "colors": { "primary": "#0055AA", "secondary": "#C8A24B", "accents": ["#112233"] },
          "typography": { "primaryFont": "Inter", "styleDescription": "clean geometric sans-serif" },
          "toneOfVoice": ["warm", "confident"],
          "imageryStyle": "candid, natural light",
          "avoid": ["never place the logo on busy backgrounds"]
        }
        """;

    // ---- Pure parse + validate seam ----

    [Fact]
    public void ParseAndValidate_ValidJson_ReturnsSuccess()
    {
        var result = BrandExtractionService.ParseAndValidate(ValidBrandJson);

        Assert.Equal(BrandExtractionStatus.Success, result.Status);
        Assert.NotNull(result.Profile);
        Assert.Equal("#0055AA", result.Profile!.Colors.Primary);
        Assert.Equal("Acme", result.Profile.BrandName);
    }

    [Fact]
    public void ParseAndValidate_ToleratesJsonFences()
    {
        var fenced = "```json\n" + ValidBrandJson + "\n```";

        var result = BrandExtractionService.ParseAndValidate(fenced);

        Assert.Equal(BrandExtractionStatus.Success, result.Status);
    }

    [Fact]
    public void ParseAndValidate_MalformedJson_ReturnsUnreadable()
    {
        var result = BrandExtractionService.ParseAndValidate("{ not valid json");

        Assert.Equal(BrandExtractionStatus.Unreadable, result.Status);
        Assert.Null(result.Profile);
    }

    [Fact]
    public void ParseAndValidate_MissingPrimaryColour_ReturnsUnreadable()
    {
        var noPrimary =
            """
            { "brandName": "Acme", "colors": { "primary": "", "secondary": null, "accents": [] },
              "typography": { "primaryFont": null, "styleDescription": "" },
              "toneOfVoice": [], "imageryStyle": "", "avoid": [] }
            """;

        var result = BrandExtractionService.ParseAndValidate(noPrimary);

        Assert.Equal(BrandExtractionStatus.Unreadable, result.Status);
    }

    // ---- End-to-end via a mocked HTTP handler ----

    [Fact]
    public async Task ExtractAsync_ParsesModelEnvelope_IntoProfile()
    {
        var service = ServiceReturning(ValidBrandJson);

        var result = await service.ExtractAsync([1, 2, 3], "brand.pdf", CancellationToken.None);

        Assert.Equal(BrandExtractionStatus.Success, result.Status);
        Assert.Equal("#0055AA", result.Profile!.Colors.Primary);
    }

    [Fact]
    public async Task ExtractAsync_UnreadableModelOutput_ReturnsUnreadable()
    {
        var service = ServiceReturning("sorry, I can't read this");

        var result = await service.ExtractAsync([1, 2, 3], "brand.pdf", CancellationToken.None);

        Assert.Equal(BrandExtractionStatus.Unreadable, result.Status);
    }

    /// <summary>A BrandExtractionService whose OpenAI call returns the given content string.</summary>
    private static BrandExtractionService ServiceReturning(string modelContent)
    {
        var envelope = JsonSerializer.Serialize(new
        {
            choices = new[] { new { message = new { content = modelContent } } },
        });

        var handler = new StubHandler(envelope);
        var http = new HttpClient(handler) { BaseAddress = new Uri("https://api.openai.com/v1/") };
        var openAi = new OpenAiTextService(http, NullLogger<OpenAiTextService>.Instance);
        return new BrandExtractionService(openAi);
    }

    private sealed class StubHandler(string body) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json"),
            });
    }
}
