using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using DTLPS.Repository;
using DTLPS.Service.PracticeSessions;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Xunit;

namespace DTLPS.Test.Api;

public sealed class PracticeSessionEndpointTests
{
    private const string Collection = "/api/practice-sessions";
    private const string Issuer = "https://issuer.dtlps.test";
    private const string Audience = "dtlps-api";
    private static readonly SymmetricSecurityKey Key = new(RandomNumberGenerator.GetBytes(32));
    private static readonly StartPracticeSessionRequest ValidStart = new("goi-day-ho:1", "dan-tranh:1", "cau-1", 75);

    [Fact]
    public async Task History_WhenTokenMissingForgedOrWithoutAccount_ReturnsUnauthorized()
    {
        using var app = CreateApp();
        using var client = app.CreateClient();

        using var anonymous = await client.GetAsync(Collection);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        SetToken(client, Guid.NewGuid(), new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32)));
        using var forged = await client.GetAsync(Collection);
        Assert.Equal(HttpStatusCode.Unauthorized, forged.StatusCode);

        SetToken(client, Guid.Empty);
        using var withoutAccount = await client.GetAsync(Collection);
        Assert.Equal(HttpStatusCode.Unauthorized, withoutAccount.StatusCode);
    }

    [Theory]
    [InlineData("goi-day-ho:2", "dan-tranh:1", "cau-1", 75)]
    [InlineData("goi-day-ho:1", "co-tranh:1", "cau-1", 75)]
    [InlineData("goi-day-ho:1", "dan-tranh:1", "cau-3", 75)]
    [InlineData("goi-day-ho:1", "dan-tranh:1", "cau-1", 80)]
    public async Task Start_WhenLessonSelectionUnsupported_ReturnsBadRequest(
        string songVersion, string instrumentConfigVersion, string segment, int tempoPercent)
    {
        using var app = CreateApp();
        using var client = app.CreateClient();
        SetToken(client, Guid.NewGuid());

        using var response = await client.PostAsJsonAsync(Collection,
            new StartPracticeSessionRequest(songVersion, instrumentConfigVersion, segment, tempoPercent));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [PostgresFact]
    public async Task PracticeSession_WhenRetriedConcurrently_SavesOneResultForTheOwner()
    {
        var schema = $"dtlps_test_{Guid.NewGuid():N}";
        var connectionString = new NpgsqlConnectionStringBuilder(PostgresFactAttribute.ConnectionString) { SearchPath = schema };
        await using var postgres = new NpgsqlConnection(connectionString.ConnectionString);
        await postgres.OpenAsync();
        await using var createSchema = new NpgsqlCommand($"CREATE SCHEMA {schema}", postgres);
        await createSchema.ExecuteNonQueryAsync();

        try
        {
            using var app = CreateApp(connectionString.ConnectionString);
            await using (var scope = app.Services.CreateAsyncScope())
            {
                await scope.ServiceProvider.GetRequiredService<DtlpsDbContext>().Database.MigrateAsync();
            }

            using var owner = app.CreateClient();
            using var other = app.CreateClient();
            SetToken(owner, Guid.NewGuid());
            SetToken(other, Guid.NewGuid());

            using var startResponse = await owner.PostAsJsonAsync(Collection, ValidStart);
            Assert.Equal(HttpStatusCode.Created, startResponse.StatusCode);
            var started = Assert.IsType<PracticeSessionStarted>(await startResponse.Content.ReadFromJsonAsync<PracticeSessionStarted>());
            Assert.Equal(7, started.TargetNoteCount);
            Assert.Empty((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);

            var path = $"{Collection}/{started.Id}/result";
            var scores = new CompletePracticeSessionRequest
            {
                TargetNoteCount = 7,
                OnTimeNoteCount = 5,
                InPitchNoteCount = 4,
                MissedNoteCount = 1,
                UnclearPitchNoteCount = 1,
                ExtraNoteCount = 2,
                CompletedAt = DateTimeOffset.FromUnixTimeMilliseconds(started.StartedAt.ToUnixTimeMilliseconds()),
            };

            using var foreign = await other.PutAsJsonAsync(path, scores);
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
            using var wrongTotal = await owner.PutAsJsonAsync(path, scores with { TargetNoteCount = 8 });
            Assert.Equal(HttpStatusCode.BadRequest, wrongTotal.StatusCode);
            using var impossiblePitch = await owner.PutAsJsonAsync(path, scores with { InPitchNoteCount = 6 });
            Assert.Equal(HttpStatusCode.BadRequest, impossiblePitch.StatusCode);

            var responses = await Task.WhenAll(
                owner.PutAsJsonAsync(path, scores),
                owner.PutAsJsonAsync(path, scores with { ExtraNoteCount = 3 }));
            using var first = responses[0];
            using var second = responses[1];
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
            Assert.Equal(HttpStatusCode.OK, second.StatusCode);
            var saved = Assert.IsType<CompletedPracticeSession>(await first.Content.ReadFromJsonAsync<CompletedPracticeSession>());
            Assert.Equal(saved, await second.Content.ReadFromJsonAsync<CompletedPracticeSession>());
            Assert.Equal(started.Id, saved.Id);
            Assert.Equal(scores.CompletedAt, saved.CompletedAt);
            Assert.Equal(71, saved.OnTimePercent);
            Assert.Equal(57, saved.InPitchPercent);
            Assert.Equal(saved, Assert.Single((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!));
            Assert.Empty((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection + "?offset=1&limit=1"))!);
            Assert.Empty((await other.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);
        }
        finally
        {
            await using var dropSchema = new NpgsqlCommand($"DROP SCHEMA {schema} CASCADE", postgres);
            await dropSchema.ExecuteNonQueryAsync();
        }
    }

    private static WebApplicationFactory<Program> CreateApp(string? connectionString = null)
        => new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            if (connectionString is not null)
                builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
                    new Dictionary<string, string?> { ["ConnectionStrings:Default"] = connectionString }));

            builder.ConfigureServices(services => services.Configure<JwtBearerOptions>(
                JwtBearerDefaults.AuthenticationScheme, options =>
                {
                    options.Authority = Issuer;
                    options.Audience = Audience;
                    options.Configuration = new OpenIdConnectConfiguration { Issuer = Issuer };
                    options.Configuration.SigningKeys.Add(Key);
                }));
        });

    private static void SetToken(HttpClient client, Guid userId, SymmetricSecurityKey? key = null)
    {
        var token = new JwtSecurityToken(Issuer, Audience, [new Claim("sub", userId.ToString())],
            expires: DateTime.UtcNow.AddMinutes(5), signingCredentials: new SigningCredentials(key ?? Key, SecurityAlgorithms.HmacSha256));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
    }
}

public sealed class PostgresFactAttribute : FactAttribute
{
    public static string? ConnectionString => Environment.GetEnvironmentVariable("DTLPS_TEST_CONNECTION_STRING");

    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(ConnectionString))
            Skip = "Set DTLPS_TEST_CONNECTION_STRING to a PostgreSQL test database.";
    }
}
