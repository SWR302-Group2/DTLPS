using DTLPS.Repository;
using DTLPS.Repository.Entities;

namespace DTLPS.Service.PracticeSessions;

public sealed class PracticeSessionService(PracticeSessionRepository repository, TimeProvider timeProvider)
{
    private static readonly TimeSpan ClockTolerance = TimeSpan.FromMinutes(5);

    // shortcut: Đối chiếu catalog.ts khi thêm phiên bản. Chuyển sang dữ liệu chung khi FE đọc catalog từ cùng nguồn.
    private static readonly Dictionary<string, (int First, int Second)> SongNoteCounts = new()
    {
        ["goi-day-ho:1"] = (7, 7),
        ["qua-nhip-cau:1"] = (7, 7),
        ["cau-hat-dong-que:1"] = (9, 9),
        ["nhip-mai-cheo:1"] = (7, 7),
        ["tieng-trong-lang:1"] = (9, 9),
    };

    public async Task<PracticeSessionStarted> StartAsync(
        Guid userId, StartPracticeSessionRequest request, CancellationToken cancellationToken)
    {
        if (!SongNoteCounts.TryGetValue(request.SongVersion, out var counts))
            throw new PracticeSessionValidationException("Phiên bản bài tập không được hỗ trợ.");

        if (request.InstrumentConfigVersion != "dan-tranh:1")
            throw new PracticeSessionValidationException("Cấu hình đàn này chưa hỗ trợ chấm điểm.");

        if (request.TempoPercent is not (75 or 100))
            throw new PracticeSessionValidationException("Tốc độ phải là 75% hoặc 100%.");

        var targetNoteCount = request.Segment switch
        {
            "ca-bai" => counts.First + counts.Second,
            "cau-1" => counts.First,
            "cau-2" => counts.Second,
            _ => throw new PracticeSessionValidationException("Đoạn tập không hợp lệ."),
        };

        var session = new PracticeSession
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            SongVersion = request.SongVersion,
            InstrumentConfigVersion = request.InstrumentConfigVersion,
            Segment = request.Segment,
            TempoPercent = request.TempoPercent,
            TargetNoteCount = targetNoteCount,
            StartedAt = timeProvider.GetUtcNow(),
        };

        await repository.AddAsync(session, cancellationToken);
        return new PracticeSessionStarted(session.Id, session.TargetNoteCount, session.StartedAt);
    }

    public async Task<CompletedPracticeSession?> CompleteAsync(
        Guid userId, Guid sessionId, CompletePracticeSessionRequest request, CancellationToken cancellationToken)
    {
        var session = await repository.FindAsync(userId, sessionId, cancellationToken);
        if (session is null)
            return null;

        if (session.CompletedAt != null)
            return ToResult(session);

        var total = session.TargetNoteCount;
        if (request.TargetNoteCount != total || request.MissedNoteCount < 0 || request.MissedNoteCount > total)
            throw new PracticeSessionValidationException("Tổng số nốt hoặc số nốt bỏ lỡ không khớp đoạn tập.");

        var played = total - request.MissedNoteCount;
        if (request.OnTimeNoteCount < 0 || request.OnTimeNoteCount > played ||
            request.UnclearPitchNoteCount < 0 || request.UnclearPitchNoteCount > played ||
            request.InPitchNoteCount < 0 || request.InPitchNoteCount > played - request.UnclearPitchNoteCount ||
            request.ExtraNoteCount < 0)
            throw new PracticeSessionValidationException("Số nốt trong kết quả không hợp lệ.");

        var completedAt = request.CompletedAt.ToUniversalTime();
        if (session.StartedAt - completedAt > ClockTolerance || completedAt - timeProvider.GetUtcNow() > ClockTolerance)
            throw new PracticeSessionValidationException("Thời điểm hoàn thành lượt tập không hợp lệ.");

        session.CompletedAt = completedAt;
        session.OnTimeNoteCount = request.OnTimeNoteCount;
        session.InPitchNoteCount = request.InPitchNoteCount;
        session.MissedNoteCount = request.MissedNoteCount;
        session.UnclearPitchNoteCount = request.UnclearPitchNoteCount;
        session.ExtraNoteCount = request.ExtraNoteCount;

        return ToResult(await repository.CompleteAsync(session, cancellationToken));
    }

    public async Task<IReadOnlyList<CompletedPracticeSession>> ListCompletedAsync(
        Guid userId, int offset, int limit, CancellationToken cancellationToken)
    {
        var sessions = await repository.ListCompletedAsync(userId, offset, limit, cancellationToken);
        return sessions.Select(ToResult).ToArray();
    }

    private static CompletedPracticeSession ToResult(PracticeSession session) => new(
        session.Id, session.SongVersion, session.InstrumentConfigVersion, session.Segment, session.TempoPercent,
        session.TargetNoteCount, session.OnTimeNoteCount, session.InPitchNoteCount, session.MissedNoteCount,
        session.UnclearPitchNoteCount, session.ExtraNoteCount, session.CompletedAt!.Value);
}

public sealed class PracticeSessionValidationException(string message) : Exception(message)
{
}
