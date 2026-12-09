using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using LuyenTranh.Repository;
using LuyenTranh.Service.PracticeSessions;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Xunit;

namespace LuyenTranh.Test.Api;

public sealed class PracticeSessionEndpointTests
{
    private const string Collection = "/api/practice-sessions";
    private const string Issuer = "https://issuer.luyen-tranh.test";
    private const string Audience = "luyen-tranh-api";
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
    [InlineData("goi-day-ho", "dan-tranh:1", "cau-1", 75)]
    [InlineData("goi-day-ho:1", "dan-tranh:0", "cau-1", 75)]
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
    public Task PracticeSession_WhenRetriedConcurrently_SavesOneResultForTheOwner()
        => InTestSchemaAsync(async connectionString =>
        {
            using var app = CreateApp(connectionString);
            var legacyUserId = Guid.NewGuid();
            var legacyId = Guid.NewGuid();
            var pendingLegacyId = Guid.NewGuid();
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<LuyenTranhDbContext>();
                var migrator = db.GetService<IMigrator>();
                await migrator.MigrateAsync("20261206093051_TrackPracticeSessionCompletion");
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    INSERT INTO practice_sessions ("Id", "UserId", "SongVersion", "InstrumentConfigVersion", "Segment",
                        "TempoPercent", "TargetNoteCount", "OnTimeNoteCount", "InPitchNoteCount", "MissedNoteCount",
                        "UnclearPitchNoteCount", "ExtraNoteCount", "StartedAt", "CompletedAt")
                    VALUES
                    ({legacyId}, {legacyUserId}, 'goi-day-ho:1', 'dan-tranh:1', 'cau-1', 75, 7, 5, 4, 1, 1, 2, now() - interval '2 hours', now() - interval '1 hour'),
                    ({pendingLegacyId}, {legacyUserId}, 'old-lesson:1', 'dan-tranh:1', 'cau-1', 75, 7, 0, 0, 0, 0, 0, now() - interval '3 hours', NULL);
                    """);
                await migrator.MigrateAsync();

                var migrated = await db.PracticeSessions.AsNoTracking().SingleAsync(item => item.Id == legacyId);
                Assert.NotNull(migrated.SongVersionId);
                Assert.NotNull(migrated.SegmentId);
                Assert.NotNull(migrated.InstrumentConfigId);
                Assert.Null(migrated.ScorerVersion);
            }

            using var owner = app.CreateClient();
            using var other = app.CreateClient();
            using var legacy = app.CreateClient();
            SetToken(owner, Guid.NewGuid());
            SetToken(other, Guid.NewGuid());
            SetToken(legacy, legacyUserId);

            var migratedHistory = Assert.Single((await legacy.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);
            Assert.Equal(legacyId, migratedHistory.Id);
            Assert.Equal(5, migratedHistory.OnTimeNoteCount);
            Assert.Empty(migratedHistory.Measures);
            using var legacyResponse = await legacy.PutAsJsonAsync($"{Collection}/{pendingLegacyId}/result", new CompletePracticeSessionRequest
            {
                TargetNoteCount = 7, OnTimeNoteCount = 5, InPitchNoteCount = 4, MissedNoteCount = 1,
                UnclearPitchNoteCount = 1, ExtraNoteCount = 2, CompletedAt = DateTimeOffset.UtcNow,
            });
            Assert.Equal(HttpStatusCode.OK, legacyResponse.StatusCode);
            var history = (await legacy.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!;
            Assert.Equal(new[] { legacyId, pendingLegacyId }, history.Select(item => item.Id));
            Assert.Equal("old-lesson:1", history[1].SongVersion);

            using var unpublished = await owner.PostAsJsonAsync(Collection, ValidStart with { InstrumentConfigVersion = "co-tranh:1" });
            Assert.Equal(HttpStatusCode.BadRequest, unpublished.StatusCode);

            using var startResponse = await owner.PostAsJsonAsync(Collection, ValidStart);
            Assert.Equal(HttpStatusCode.Created, startResponse.StatusCode);
            var started = Assert.IsType<PracticeSessionStarted>(await startResponse.Content.ReadFromJsonAsync<PracticeSessionStarted>());
            Assert.Equal(7, started.TargetNoteCount);
            Assert.Empty((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);

            var path = $"{Collection}/{started.Id}/result";
            PracticeMeasureScore[] measures =
            [
                new(1, 2, 2, 0, 0, 1, 1, 0, 0, 0, 0),
                new(2, 2, 1, 1, 0, 1, 0, 0, 0, 1, 1),
                new(3, 2, 1, 0, 0, 1, 0, 0, 1, 0, 0),
                new(4, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1),
            ];
            var scores = new CompletePracticeSessionRequest { Measures = measures };

            using var foreign = await other.PutAsJsonAsync(path, scores);
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
            using var withoutMeasures = await owner.PutAsJsonAsync(path, new CompletePracticeSessionRequest());
            Assert.Equal(HttpStatusCode.BadRequest, withoutMeasures.StatusCode);
            using var incompleteMeasure = await owner.PutAsJsonAsync(path, new { measures = new[] { new { measure = 1 } } });
            Assert.Equal(HttpStatusCode.BadRequest, incompleteMeasure.StatusCode);
            using var wrongTotal = await owner.PutAsJsonAsync(path, scores with
            {
                Measures = [measures[0] with { TargetNoteCount = 3 }, .. measures.Skip(1)],
            });
            Assert.Equal(HttpStatusCode.BadRequest, wrongTotal.StatusCode);
            using var impossiblePitch = await owner.PutAsJsonAsync(path, scores with
            {
                Measures = [measures[0] with { InPitchNoteCount = 0 }, .. measures.Skip(1)],
            });
            Assert.Equal(HttpStatusCode.BadRequest, impossiblePitch.StatusCode);

            await using (var scope = app.Services.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<LuyenTranhDbContext>();
                await db.Database.ExecuteSqlInterpolatedAsync($"UPDATE practice_sessions SET status = 'expired' WHERE id = {started.Id}");
            }

            var responses = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => owner.PutAsJsonAsync(path, scores)));
            var results = new List<CompletedPracticeSession>();
            foreach (var response in responses)
            {
                using (response)
                {
                    Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                    results.Add(Assert.IsType<CompletedPracticeSession>(await response.Content.ReadFromJsonAsync<CompletedPracticeSession>()));
                }
            }

            var saved = results[0];
            Assert.All(results, result => Assert.Equivalent(saved, result, strict: true));
            using var different = await owner.PutAsJsonAsync(path, scores with
            {
                Measures = [measures[0] with { ExtraNoteCount = 3 }, .. measures.Skip(1)],
            });
            Assert.Equal(HttpStatusCode.Conflict, different.StatusCode);
            using var reordered = await owner.PutAsJsonAsync(path, scores with { Measures = [.. measures.Reverse()] });
            Assert.Equal(HttpStatusCode.OK, reordered.StatusCode);
            Assert.Equal(started.Id, saved.Id);
            Assert.True(saved.CompletedAt >= saved.StartedAt);
            Assert.Equal("dsp-v1", saved.ScorerVersion);
            Assert.Equal(4, saved.Measures.Count);
            Assert.Equal(71, saved.OnTimePercent);
            Assert.Equal(57, saved.InPitchPercent);
            Assert.Equivalent(saved, Assert.Single((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!), strict: true);
            Assert.Empty((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection + "?offset=1&limit=1"))!);
            Assert.Empty((await other.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);
            using var abandonCompleted = await owner.PostAsync($"{Collection}/{started.Id}/abandon", null);
            Assert.Equal(HttpStatusCode.Conflict, abandonCompleted.StatusCode);

            using var abandonedStart = await owner.PostAsJsonAsync(Collection, ValidStart);
            var abandoned = Assert.IsType<PracticeSessionStarted>(await abandonedStart.Content.ReadFromJsonAsync<PracticeSessionStarted>());
            var abandonPath = $"{Collection}/{abandoned.Id}/abandon";
            using var abandonAsOther = await other.PostAsync(abandonPath, null);
            Assert.Equal(HttpStatusCode.NotFound, abandonAsOther.StatusCode);
            using var abandon = await owner.PostAsync(abandonPath, null);
            Assert.Equal(HttpStatusCode.NoContent, abandon.StatusCode);
            using var repeatAbandon = await owner.PostAsync(abandonPath, null);
            Assert.Equal(HttpStatusCode.NoContent, repeatAbandon.StatusCode);
            using var completeAbandoned = await owner.PutAsJsonAsync($"{Collection}/{abandoned.Id}/result", scores);
            Assert.Equal(HttpStatusCode.Conflict, completeAbandoned.StatusCode);
            Assert.Single((await owner.GetFromJsonAsync<CompletedPracticeSession[]>(Collection))!);
        });

    [PostgresFact]
    public Task Complete_WhenMeasureInsertFails_RollsBackCompletion()
        => InTestSchemaAsync(async connectionString =>
        {
            using var app = CreateApp(connectionString);
            await using var scope = app.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<LuyenTranhDbContext>();
            await db.Database.MigrateAsync();

            using var owner = app.CreateClient();
            var userId = Guid.NewGuid();
            SetToken(owner, userId);
            using var start = await owner.PostAsJsonAsync(Collection, ValidStart);
            Assert.Equal(HttpStatusCode.Created, start.StatusCode);
            var session = Assert.IsType<PracticeSessionStarted>(await start.Content.ReadFromJsonAsync<PracticeSessionStarted>());

            var repository = scope.ServiceProvider.GetRequiredService<PracticeSessionRepository>();
            var invalid = new SubmittedPracticeResult(session.StartedAt, 0, 0, 0, 0, 0,
                [new() { SessionId = session.Id, Measure = 1, TargetNoteCount = 1 }]);
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => repository.CompleteAsync(userId, session.Id, invalid, default));
            Assert.Equal(PostgresErrorCodes.CheckViolation, Assert.IsType<PostgresException>(error.InnerException).SqlState);

            var saved = await repository.FindAsync(userId, session.Id, default);
            Assert.NotNull(saved);
            Assert.Null(saved.CompletedAt);
            Assert.Empty(saved.Measures);
        });

    [PostgresFact]
    public Task Catalog_WhenPublishingAnotherInstrument_KeepsSongContentLockedAndAcceptsRestMeasures()
        => InTestSchemaAsync(async connectionString =>
        {
            using var app = CreateApp(connectionString);
            await using var scope = app.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<LuyenTranhDbContext>();
            await db.Database.MigrateAsync();

            var locked = await Assert.ThrowsAsync<PostgresException>(() =>
                db.Database.ExecuteSqlRawAsync("UPDATE notes SET duration_beats = duration_beats + 1"));
            Assert.Equal(PostgresErrorCodes.CheckViolation, locked.SqlState);

            var reviewer = Guid.NewGuid();
            var restVersion = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO users (id, role) VALUES ({reviewer}, 'reviewer');
                UPDATE instrument_configs SET status = 'published', approved_by = {reviewer}, approved_at = now()
                  WHERE instrument_id = (SELECT id FROM instruments WHERE code = 'co-tranh');
                INSERT INTO song_version_configs (song_version_id, instrument_config_id, status, reviewed_by, reviewed_at)
                  SELECT v.id, c.id, 'published', {reviewer}, now()
                  FROM song_versions v JOIN songs s ON s.id = v.song_id
                  CROSS JOIN (SELECT c.id FROM instrument_configs c JOIN instruments i ON i.id = c.instrument_id WHERE i.code = 'co-tranh') c
                  WHERE s.code = 'goi-day-ho' AND v.version = 1;

                INSERT INTO song_versions (id, song_id, version, source, beats_per_bar, tempo_bpm, measure_count, status)
                  SELECT {restVersion}, id, 2, 'test', 2, 72, 2, 'draft' FROM songs WHERE code = 'goi-day-ho';
                INSERT INTO notes (id, song_version_id, code, measure, beat_start, duration_beats, symbol, octave)
                  VALUES ({Guid.NewGuid()}, {restVersion}, '1.1', 1, 0, 2, NULL, NULL),
                         ({Guid.NewGuid()}, {restVersion}, '2.1', 2, 0, 2, 'ho', 0);
                INSERT INTO segments (id, song_version_id, code, label, start_measure, end_measure)
                  VALUES ({Guid.NewGuid()}, {restVersion}, 'ca-bai', 'Test', 1, 2);
                UPDATE song_versions SET status = 'published', reviewed_by = {reviewer}, reviewed_at = now() WHERE id = {restVersion};
                INSERT INTO song_version_configs (song_version_id, instrument_config_id, status, reviewed_by, reviewed_at)
                  SELECT {restVersion}, c.id, 'published', {reviewer}, now()
                  FROM instrument_configs c JOIN instruments i ON i.id = c.instrument_id WHERE i.code = 'dan-tranh';
                """);

            using var owner = app.CreateClient();
            SetToken(owner, Guid.NewGuid());
            using var otherInstrument = await owner.PostAsJsonAsync(Collection, ValidStart with { InstrumentConfigVersion = "co-tranh:1" });
            Assert.Equal(HttpStatusCode.Created, otherInstrument.StatusCode);

            using var start = await owner.PostAsJsonAsync(Collection, ValidStart with { SongVersion = "goi-day-ho:2", Segment = "ca-bai" });
            Assert.Equal(HttpStatusCode.Created, start.StatusCode);
            var session = Assert.IsType<PracticeSessionStarted>(await start.Content.ReadFromJsonAsync<PracticeSessionStarted>());
            Assert.Equal(1, session.TargetNoteCount);
            using var complete = await owner.PutAsJsonAsync($"{Collection}/{session.Id}/result", new CompletePracticeSessionRequest
            {
                Measures = [new(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1), new(2, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0)],
            });
            Assert.Equal(HttpStatusCode.OK, complete.StatusCode);
            var saved = Assert.IsType<CompletedPracticeSession>(await complete.Content.ReadFromJsonAsync<CompletedPracticeSession>());
            Assert.Equal(0, saved.Measures[0].TargetNoteCount);
            Assert.Equal(1, saved.ExtraNoteCount);
        });

    [PostgresFact]
    public Task Catalog_WhenAdminPublishes_SongBecomesPlayableAndCodeStaysUnique()
        => InTestSchemaAsync(async connectionString =>
        {
            using var app = CreateApp(connectionString);
            await using var scope = app.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<LuyenTranhDbContext>();
            await db.Database.MigrateAsync();
            var adminId = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO users (id, role) VALUES ({adminId}, 'admin')");
            using var admin = app.CreateClient();
            using var learner = app.CreateClient();
            using var guest = app.CreateClient();
            SetToken(admin, adminId);
            SetToken(learner, Guid.NewGuid());

            const string url = "/api/catalog/songs";
            var request = new LuyenTranh.Service.Catalog.PublishLessonRequest("nhip-moi", "Nhịp mới", "Bài tập kiểm thử",
                72, 2, "Hò Xự\nNghỉ/2\nXang+ Hò");
            using var unauthorized = await guest.PostAsJsonAsync(url, request);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthorized.StatusCode);
            using var forbidden = await learner.PostAsJsonAsync(url, request);
            Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
            using var invalid = await admin.PostAsJsonAsync(url, request with { Chart = "Xang" });
            Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
            using var created = await admin.PostAsJsonAsync(url, request);
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            using var duplicate = await admin.PostAsJsonAsync(url, request);
            Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
            var catalog = await guest.GetFromJsonAsync<CatalogLesson[]>(url);
            var lesson = Assert.Single(catalog!, item => item.Id == "nhip-moi");
            Assert.True(lesson.Graded);
            Assert.Equal(3, lesson.Bars);
            Assert.Contains(lesson.Notes, note => note.Symbol == null && note.Bar == 2);
            using var practice = await learner.PostAsJsonAsync(Collection, ValidStart with { SongVersion = "nhip-moi:1", Segment = "ca-bai" });
            Assert.Equal(HttpStatusCode.Created, practice.StatusCode);
            Assert.Equal(4, (await practice.Content.ReadFromJsonAsync<PracticeSessionStarted>())!.TargetNoteCount);

            using var deniedStatistics = await learner.GetAsync("/api/catalog/admin/statistics");
            Assert.Equal(HttpStatusCode.Forbidden, deniedStatistics.StatusCode);
            var statistics = await admin.GetFromJsonAsync<CatalogStatistics>("/api/catalog/admin/statistics");
            Assert.Equal(2, statistics!.PracticeAccounts);
            var accounts = await admin.GetFromJsonAsync<CatalogAccount[]>("/api/catalog/admin/accounts");
            var learnerAccount = Assert.Single(accounts!, account => account.Role == "learner");
            using var roleChange = await admin.PutAsync($"/api/catalog/admin/accounts/{learnerAccount.Id}/reviewer", null);
            Assert.Equal(HttpStatusCode.NoContent, roleChange.StatusCode);
            using var adminRoleChange = await admin.PutAsync($"/api/catalog/admin/accounts/{adminId}/learner", null);
            Assert.Equal(HttpStatusCode.NotFound, adminRoleChange.StatusCode);

            var revision = request with { CurrentVersion = 1, Sections = "mo-dau|Mở đầu|1|1" };
            using var revised = await admin.PostAsJsonAsync(url, revision);
            Assert.Equal(HttpStatusCode.Created, revised.StatusCode);
            var published = await revised.Content.ReadFromJsonAsync<CatalogLesson>();
            Assert.Equal(2, published!.Version);
            Assert.Contains(published.Sections, section => section.Id == "mo-dau");
            using var stale = await admin.PostAsJsonAsync(url, revision);
            Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);

            using var retired = await admin.PostAsync(url + "/nhip-moi/retire", null);
            Assert.Equal(HttpStatusCode.NoContent, retired.StatusCode);
            catalog = await guest.GetFromJsonAsync<CatalogLesson[]>(url);
            Assert.DoesNotContain(catalog!, item => item.Id == "nhip-moi");
            var adminCatalog = await admin.GetFromJsonAsync<CatalogLesson[]>("/api/catalog/admin/songs");
            Assert.Equal("retired", Assert.Single(adminCatalog!, item => item.Id == "nhip-moi").Status);
            using var restored = await admin.PostAsJsonAsync(url, revision with { CurrentVersion = 2, Restore = true });
            Assert.Equal(HttpStatusCode.Created, restored.StatusCode);
            Assert.Equal(3, (await restored.Content.ReadFromJsonAsync<CatalogLesson>())!.Version);
        });

    private static async Task InTestSchemaAsync(Func<string, Task> test)
    {
        var schema = $"luyen_tranh_test_{Guid.NewGuid():N}";
        var connectionString = new NpgsqlConnectionStringBuilder(PostgresFactAttribute.ConnectionString) { SearchPath = schema };
        await using var postgres = new NpgsqlConnection(connectionString.ConnectionString);
        await postgres.OpenAsync();
        await using var createSchema = new NpgsqlCommand($"CREATE SCHEMA {schema}", postgres);
        await createSchema.ExecuteNonQueryAsync();

        try
        {
            await test(connectionString.ConnectionString);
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
    public static string? ConnectionString => Environment.GetEnvironmentVariable("LUYEN_TRANH_TEST_CONNECTION_STRING");

    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(ConnectionString))
            Skip = "Set LUYEN_TRANH_TEST_CONNECTION_STRING to a PostgreSQL test database.";
    }
}
