using DTLPS.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace DTLPS.Repository;

public sealed class PracticeSessionRepository(DtlpsDbContext db)
{
    public async Task AddAsync(PracticeSession session, CancellationToken cancellationToken)
    {
        db.PracticeSessions.Add(session);
        await db.SaveChangesAsync(cancellationToken);
    }

    public Task<PracticeSession?> FindAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken)
        => OwnedBy(userId).SingleOrDefaultAsync(session => session.Id == sessionId, cancellationToken);

    public async Task<PracticeSession> CompleteAsync(PracticeSession session, CancellationToken cancellationToken)
    {
        var owned = OwnedBy(session.UserId).Where(item => item.Id == session.Id);

        // Cập nhật có điều kiện để hai lần đồng bộ cùng mã lượt chỉ lưu một kết quả.
        await owned.Where(item => item.CompletedAt == null).ExecuteUpdateAsync(setters => setters
            .SetProperty(item => item.CompletedAt, session.CompletedAt)
            .SetProperty(item => item.OnTimeNoteCount, session.OnTimeNoteCount)
            .SetProperty(item => item.InPitchNoteCount, session.InPitchNoteCount)
            .SetProperty(item => item.MissedNoteCount, session.MissedNoteCount)
            .SetProperty(item => item.UnclearPitchNoteCount, session.UnclearPitchNoteCount)
            .SetProperty(item => item.ExtraNoteCount, session.ExtraNoteCount), cancellationToken);

        return await owned.SingleAsync(cancellationToken);
    }

    public Task<List<PracticeSession>> ListCompletedAsync(Guid userId, int offset, int limit, CancellationToken cancellationToken)
        => OwnedBy(userId).Where(session => session.CompletedAt != null)
            .OrderByDescending(session => session.CompletedAt).ThenByDescending(session => session.Id)
            .Skip(offset).Take(limit).ToListAsync(cancellationToken);

    private IQueryable<PracticeSession> OwnedBy(Guid userId)
        => db.PracticeSessions.AsNoTracking().Where(session => session.UserId == userId);
}
