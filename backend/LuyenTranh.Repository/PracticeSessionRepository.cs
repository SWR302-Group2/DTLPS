using LuyenTranh.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyenTranh.Repository;

public sealed class PracticeSessionRepository(LuyenTranhDbContext db)
{
    public async Task AddAsync(PracticeSession session, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"INSERT INTO users (id) VALUES ({session.UserId}) ON CONFLICT (id) DO NOTHING", cancellationToken);
        db.PracticeSessions.Add(session);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    public Task<PracticeSession?> FindAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken)
        => OwnedBy(userId).Include(session => session.Measures)
            .SingleOrDefaultAsync(session => session.Id == sessionId, cancellationToken);

    public async Task<PracticeSession?> CompleteAsync(
        Guid userId, Guid sessionId, SubmittedPracticeResult result, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        // Chỉ giao dịch thắng được ghi kết quả ô nhịp. Bất kỳ lỗi ghi nào cũng rollback trạng thái lượt.
        var updated = await OpenSessions(userId, sessionId).ExecuteUpdateAsync(setters => setters
            .SetProperty(item => item.Status, PracticeSessionStatus.Completed)
            .SetProperty(item => item.CompletedAt, result.CompletedAt)
            .SetProperty(item => item.OnTimeNoteCount, result.OnTimeNoteCount)
            .SetProperty(item => item.InPitchNoteCount, result.InPitchNoteCount)
            .SetProperty(item => item.MissedNoteCount, result.MissedNoteCount)
            .SetProperty(item => item.UnclearPitchNoteCount, result.UnclearPitchNoteCount)
            .SetProperty(item => item.ExtraNoteCount, result.ExtraNoteCount), cancellationToken);

        if (updated == 1 && result.Measures.Count > 0)
        {
            db.PracticeMeasureResults.AddRange(result.Measures);
            await db.SaveChangesAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        return await FindAsync(userId, sessionId, cancellationToken);
    }

    public async Task<PracticeSessionStatus?> AbandonAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken)
    {
        var updated = await OpenSessions(userId, sessionId).ExecuteUpdateAsync(
            setters => setters.SetProperty(item => item.Status, PracticeSessionStatus.Abandoned), cancellationToken);

        if (updated == 1)
            return PracticeSessionStatus.Abandoned;

        return await OwnedBy(userId).Where(session => session.Id == sessionId)
            .Select(session => (PracticeSessionStatus?)session.Status).SingleOrDefaultAsync(cancellationToken);
    }

    public Task<List<PracticeSession>> ListCompletedAsync(Guid userId, int offset, int limit, CancellationToken cancellationToken)
        => OwnedBy(userId).Where(session => session.Status == PracticeSessionStatus.Completed).Include(session => session.Measures)
            .OrderByDescending(session => session.StartedAt).ThenByDescending(session => session.Id)
            .Skip(offset).Take(limit).ToListAsync(cancellationToken);

    private IQueryable<PracticeSession> OwnedBy(Guid userId)
        => db.PracticeSessions.AsNoTracking().Where(session => session.UserId == userId);

    private IQueryable<PracticeSession> OpenSessions(Guid userId, Guid sessionId)
        => OwnedBy(userId).Where(session => session.Id == sessionId
            && (session.Status == PracticeSessionStatus.Started || session.Status == PracticeSessionStatus.Expired));
}

public sealed record SubmittedPracticeResult(
    DateTimeOffset CompletedAt,
    int OnTimeNoteCount,
    int InPitchNoteCount,
    int MissedNoteCount,
    int UnclearPitchNoteCount,
    int ExtraNoteCount,
    IReadOnlyList<PracticeMeasureResult> Measures);
