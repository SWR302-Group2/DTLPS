using LuyenTranh.Repository.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LuyenTranh.Repository;

public sealed class CatalogRepository(LuyenTranhDbContext db)
{
    private IQueryable<InstrumentConfig> PracticeConfig =>
        from config in db.Set<InstrumentConfig>()
        join instrument in db.Set<Instrument>() on config.InstrumentId equals instrument.Id
        where instrument.Code == "dan-tranh" && config.Version == 1 && config.Status == "published"
        select config;

    public Task<bool> IsAdminAsync(Guid userId, CancellationToken cancellationToken)
        => db.Set<User>().AnyAsync(user => user.Id == userId && user.Role == "admin", cancellationToken);

    public async Task<CatalogStatistics> StatisticsAsync(CancellationToken cancellationToken)
        => new(await db.Set<User>().CountAsync(cancellationToken),
            await db.Set<SongVersion>().Where(version => version.Status == "published")
                .Select(version => version.SongId).Distinct().CountAsync(cancellationToken),
            await db.PracticeSessions.CountAsync(session => session.Status == PracticeSessionStatus.Completed,
                cancellationToken));

    public Task<List<CatalogAccount>> ListAccountsAsync(int offset, CancellationToken cancellationToken)
        => db.Set<User>().OrderBy(user => user.Id).Skip(offset).Take(50)
            .Select(user => new CatalogAccount(user.Id, user.Role)).ToListAsync(cancellationToken);

    public Task<int> EnsureAccountAsync(Guid id, CancellationToken token)
        => db.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO users (id) VALUES ({id}) ON CONFLICT (id) DO NOTHING", token);

    public Task<int> SetAccountRoleAsync(Guid id, string role, CancellationToken cancellationToken)
        => db.Set<User>().Where(user => user.Id == id && user.Role != "admin")
            .ExecuteUpdateAsync(setters => setters.SetProperty(user => user.Role, role), cancellationToken);

    public async Task<int> RetireAsync(string code, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var songs = db.Set<Song>().Where(song => song.Code == code);
        if (await songs.ExecuteUpdateAsync(update => update.SetProperty(song => song.Title, song => song.Title),
                cancellationToken) == 0) return 0;
        var count = await db.Set<SongVersion>().Where(version => version.Status == "published"
            && songs.Any(song => song.Id == version.SongId))
            .ExecuteUpdateAsync(update => update.SetProperty(version => version.Status, "retired"), cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return count;
    }

    public async Task<IReadOnlyList<CatalogLesson>> ListPublishedAsync(CancellationToken cancellationToken,
        bool includeRetired = false)
    {
        var versions = await (
            from song in db.Set<Song>()
            join version in db.Set<SongVersion>() on song.Id equals version.SongId
            where version.Status == "published" || (includeRetired && version.Status == "retired")
            orderby song.Code, version.Version descending
            select new
            {
                song.Code, song.Title, version.Id, version.Version, version.TempoBpm, version.BeatsPerBar,
                version.MeasureCount, version.Source, version.Status,
                Graded = (from pair in db.Set<SongVersionConfig>()
                          join config in PracticeConfig on pair.InstrumentConfigId equals config.Id
                          where pair.SongVersionId == version.Id && pair.Status == "published"
                          select pair).Any()
            }).ToListAsync(cancellationToken);
        var latest = versions.DistinctBy(version => version.Code).ToArray();
        var ids = latest.Select(version => version.Id).ToArray();
        var notes = await db.Set<SongNote>().AsNoTracking().Where(note => ids.Contains(note.SongVersionId))
            .OrderBy(note => note.Measure).ThenBy(note => note.BeatStart).ToListAsync(cancellationToken);
        var sections = await db.Set<Segment>().AsNoTracking().Where(section => ids.Contains(section.SongVersionId))
            .OrderBy(section => section.Code == "ca-bai" ? 0 : 1).ThenBy(section => section.StartMeasure)
            .ToListAsync(cancellationToken);
        var notesByVersion = notes.ToLookup(note => note.SongVersionId);
        var sectionsByVersion = sections.ToLookup(section => section.SongVersionId);
        return latest.Select(version => new CatalogLesson(
            version.Code, version.Version, version.Title, version.TempoBpm, version.BeatsPerBar, version.MeasureCount,
            version.Graded,
            notesByVersion[version.Id].Select(note => new CatalogNote(note.Code, note.Measure, note.BeatStart,
                note.DurationBeats, note.Symbol, note.Octave)).ToArray(),
            sectionsByVersion[version.Id].Select(section => new CatalogSection(section.Code, section.Label,
                section.StartMeasure, section.EndMeasure)).ToArray(), version.Source, version.Status)).ToArray();
    }

    public async Task<bool> PublishAsync(CatalogLesson lesson, string source, Guid adminId,
        DateTimeOffset reviewedAt, CancellationToken cancellationToken, bool restore = false)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var configId = await PracticeConfig.Select(config => config.Id).SingleAsync(cancellationToken);
        Guid songId;
        if (lesson.Version == 1)
        {
            songId = Guid.NewGuid();
            db.Add(new Song { Id = songId, Code = lesson.Id, Title = lesson.Title });
        }
        else
        {
            var songs = db.Set<Song>().Where(song => song.Code == lesson.Id);
            // Updating the row serializes concurrent changes to the same song.
            if (await songs.ExecuteUpdateAsync(update => update.SetProperty(song => song.Title, lesson.Title),
                    cancellationToken) == 0) return false;
            songId = await songs.Select(song => song.Id).SingleAsync(cancellationToken);
            var latest = await db.Set<SongVersion>().Where(version => version.SongId == songId)
                .OrderByDescending(version => version.Version).FirstOrDefaultAsync(cancellationToken);
            if (latest is null || latest.Version != lesson.Version - 1
                || latest.Status != (restore ? "retired" : "published")) return false;
        }
        var version = new SongVersion
        {
            Id = Guid.NewGuid(), SongId = songId, Version = lesson.Version, Source = source,
            TempoBpm = lesson.Bpm, BeatsPerBar = lesson.BeatsPerBar, MeasureCount = lesson.Bars
        };
        db.Add(version);
        db.Set<SongNote>().AddRange(lesson.Notes.Select(note => new SongNote
        {
            Id = Guid.NewGuid(), SongVersionId = version.Id, Code = note.Id, Measure = note.Bar,
            BeatStart = note.Beat, DurationBeats = note.Length, Symbol = note.Symbol, Octave = note.Octave
        }));
        db.Set<Segment>().AddRange(lesson.Sections.Select(section => new Segment
        {
            Id = Guid.NewGuid(), SongVersionId = version.Id, Code = section.Id, Label = section.Name,
            StartMeasure = section.FirstBar, EndMeasure = section.LastBar
        }));
        try
        {
            // PostgreSQL locks notes and sections after their version is published.
            await db.SaveChangesAsync(cancellationToken);
            version.Status = "published";
            version.ReviewedBy = adminId;
            version.ReviewedAt = reviewedAt;
            await db.SaveChangesAsync(cancellationToken);
            db.Add(new SongVersionConfig
            {
                SongVersionId = version.Id, InstrumentConfigId = configId, Status = "published",
                ReviewedBy = adminId, ReviewedAt = reviewedAt
            });
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return false;
        }
    }

    public Task<PracticeSelection?> FindPublishedSegmentAsync(
        string songCode, int songVersion, string instrumentCode, int configVersion, string segmentCode,
        CancellationToken cancellationToken)
    {
        var selections =
            from song in db.Set<Song>()
            join version in db.Set<SongVersion>() on song.Id equals version.SongId
            join segment in db.Set<Segment>() on version.Id equals segment.SongVersionId
            join pair in db.Set<SongVersionConfig>() on version.Id equals pair.SongVersionId
            join config in db.Set<InstrumentConfig>() on pair.InstrumentConfigId equals config.Id
            join instrument in db.Set<Instrument>() on config.InstrumentId equals instrument.Id
            where song.Code == songCode && version.Version == songVersion && segment.Code == segmentCode
                && instrument.Code == instrumentCode && config.Version == configVersion
                && version.Status == "published" && pair.Status == "published" && config.Status == "published"
            select new PracticeSelection(version.Id, config.Id, segment.Id, db.Set<SongNote>().Count(note =>
                note.SongVersionId == version.Id && note.Measure >= segment.StartMeasure && note.Measure <= segment.EndMeasure
                && note.Symbol != null));

        return selections.SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<Dictionary<int, int>> GetTargetsByMeasureAsync(Guid segmentId, CancellationToken cancellationToken)
    {
        var segment = await db.Set<Segment>().AsNoTracking().SingleAsync(item => item.Id == segmentId, cancellationToken);
        var counts = await db.Set<SongNote>()
            .Where(note => note.SongVersionId == segment.SongVersionId && note.Symbol != null
                && note.Measure >= segment.StartMeasure && note.Measure <= segment.EndMeasure)
            .GroupBy(note => note.Measure)
            .Select(group => new { Measure = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.Measure, item => item.Count, cancellationToken);

        return Enumerable.Range(segment.StartMeasure, segment.EndMeasure - segment.StartMeasure + 1)
            .ToDictionary(measure => measure, measure => counts.GetValueOrDefault(measure));
    }
}

public sealed record CatalogStatistics(int PracticeAccounts, int PublishedSongs, int CompletedSessions);
public sealed record CatalogAccount(Guid Id, string Role);

public sealed record PracticeSelection(Guid SongVersionId, Guid InstrumentConfigId, Guid SegmentId, int TargetNoteCount);
