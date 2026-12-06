using DTLPS.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace DTLPS.Repository;

public sealed class CatalogRepository(DtlpsDbContext db)
{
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

public sealed record PracticeSelection(Guid SongVersionId, Guid InstrumentConfigId, Guid SegmentId, int TargetNoteCount);
