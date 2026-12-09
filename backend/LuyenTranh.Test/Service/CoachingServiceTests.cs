using System.Net;
using System.Net.Http.Json;
using LuyenTranh.Service.PracticeSessions;
using Xunit;

namespace LuyenTranh.Test.Service;

public sealed class CoachingServiceTests
{
    [Fact]
    public async Task AdviceSendsScoresAndReturnsProviderText()
    {
        using var client = new HttpClient(new Provider());
        var service = new CoachingService(client);

        var advice = await service.AdviseAsync("gemini-flash-latest", "test-key",
            new CoachingRequest(8, 5, 6, 1, 0), CancellationToken.None);

        Assert.Equal("Tập chậm theo phách.", advice);
    }

    private sealed class Provider : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        {
            Assert.Equal(HttpMethod.Post, request.Method);
            Assert.Equal("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
                request.RequestUri?.AbsoluteUri);
            Assert.Equal("test-key", Assert.Single(request.Headers.GetValues("x-goog-api-key")));
            var body = await request.Content!.ReadAsStringAsync(token);
            Assert.Contains("RhythmCorrect", body);
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new
                {
                    candidates = new[]
                    {
                        new { content = new { parts = new[] {
                            new { text = "Hidden", thought = true },
                            new { text = " Tập chậm ", thought = false },
                            new { text = "theo phách. ", thought = false }
                        } } }
                    }
                })
            };
        }
    }
}
