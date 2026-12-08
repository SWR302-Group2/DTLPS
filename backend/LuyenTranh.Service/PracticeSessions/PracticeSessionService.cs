using System.Globalization;
using LuyenTranh.Repository;
using LuyenTranh.Repository.Entities;

namespace LuyenTranh.Service.PracticeSessions;

public sealed class PracticeSessionService(
    PracticeSessionRepository repository, CatalogRepository catalog, TimeProvider timeProvider)
{
    private static readonly TimeSpan LegacyClockTolerance = TimeSpan.FromMinutes(5);

    public async Task<PracticeSessionStarted> StartAsync(
        Guid userId, StartPracticeSessionRequest request, CancellationToken cancellationToken)
    {
        if (request.TempoPercent is not (75 or 100))
            throw new PracticeSessionValidationException("Tốc độ phải là 75% hoặc 100%.");

        var (songCode, songVersion) = ParseVersionKey(request.SongVersion);
        var (instrumentCode, configVersion) = ParseVersionKey(request.InstrumentConfigVersion);
        var selection = await catalog.FindPublishedSegmentAsync(songCode, songVersion, instrumentCode, configVersion,
            request.Segment, cancellationToken);
        if (selection is null || selection.TargetNoteCount == 0)
            throw new PracticeSessionValidationException("Bài, đoạn hoặc cấu hình đàn chưa hỗ trợ chấm điểm.");

        var session = new PracticeSession
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            SongVersion = request.SongVersion,
            InstrumentConfigVersion = request.InstrumentConfigVersion,
            Segment = request.Segment,
            SongVersionId = selection.SongVersionId,
            InstrumentConfigId = selection.InstrumentConfigId,
            SegmentId = selection.SegmentId,
            ScorerVersion = request.ScorerVersion,
            TempoPercent = request.TempoPercent,
            TargetNoteCount = selection.TargetNoteCount,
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

        if (session.Status == PracticeSessionStatus.Abandoned)
            throw new PracticeSessionConflictException("Lượt tập đã được bỏ dở.");

        var submitted = session.ScorerVersion is null
            ? ReadLegacyResult(session, request, timeProvider.GetUtcNow())
            : await ReadMeasureResultsAsync(session, request.Measures, cancellationToken);

        if (session.Status != PracticeSessionStatus.Completed)
            session = await repository.CompleteAsync(userId, sessionId, submitted, cancellationToken);

        if (session is null)
            return null;

        if (!MatchesSavedResult(session, submitted))
            throw new PracticeSessionConflictException("Lượt tập đã được lưu với kết quả khác hoặc đã bị bỏ dở.");

        return ToResult(session);
    }

    public async Task<bool> AbandonAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken)
    {
        var status = await repository.AbandonAsync(userId, sessionId, cancellationToken);
        if (status == PracticeSessionStatus.Completed)
            throw new PracticeSessionConflictException("Lượt tập đã hoàn thành.");

        return status == PracticeSessionStatus.Abandoned;
    }

    public async Task<IReadOnlyList<CompletedPracticeSession>> ListCompletedAsync(
        Guid userId, int offset, int limit, CancellationToken cancellationToken)
    {
        var sessions = await repository.ListCompletedAsync(userId, offset, limit, cancellationToken);
        return sessions.Select(ToResult).ToArray();
    }

    private async Task<SubmittedPracticeResult> ReadMeasureResultsAsync(
        PracticeSession session, PracticeMeasureScore?[]? measures, CancellationToken cancellationToken)
    {
        if (measures is null)
            throw new PracticeSessionValidationException("Cần gửi kết quả từng ô nhịp.");

        var receivedAt = timeProvider.GetUtcNow();
        var targets = await catalog.GetTargetsByMeasureAsync(session.SegmentId!.Value, cancellationToken);
        return ReadMeasureResults(session, measures, targets, receivedAt);
    }

    internal static SubmittedPracticeResult ReadMeasureResults(
        PracticeSession session, IReadOnlyList<PracticeMeasureScore?> measures,
        IReadOnlyDictionary<int, int> targets, DateTimeOffset receivedAt)
    {
        if (measures.Count != targets.Count || targets.Values.Sum() != session.TargetNoteCount)
            throw new PracticeSessionValidationException("Kết quả phải có đủ số ô nhịp của đoạn tập.");

        var remaining = new Dictionary<int, int>(targets);
        var results = new List<PracticeMeasureResult>(measures.Count);
        foreach (var score in measures)
        {
            if (score is null || !remaining.Remove(score.Measure, out var expected) || score.TargetNoteCount != expected)
                throw new PracticeSessionValidationException("Ô nhịp bị trùng hoặc số nốt không khớp với bản tập.");

            if (score.OnTimeNoteCount < 0 || score.EarlyNoteCount < 0 || score.LateNoteCount < 0 || score.MissedNoteCount < 0 ||
                score.InPitchNoteCount < 0 || score.HighNoteCount < 0 || score.LowNoteCount < 0 ||
                score.UnclearPitchNoteCount < 0 || score.ExtraNoteCount < 0 ||
                (long)score.OnTimeNoteCount + score.EarlyNoteCount + score.LateNoteCount + score.MissedNoteCount != expected ||
                (long)score.InPitchNoteCount + score.HighNoteCount + score.LowNoteCount + score.UnclearPitchNoteCount + score.MissedNoteCount != expected)
                throw new PracticeSessionValidationException("Phân loại nhịp hoặc cao độ trong ô nhịp không đủ số nốt.");

            results.Add(new PracticeMeasureResult
            {
                SessionId = session.Id,
                Measure = score.Measure,
                TargetNoteCount = score.TargetNoteCount,
                OnTimeNoteCount = score.OnTimeNoteCount,
                EarlyNoteCount = score.EarlyNoteCount,
                LateNoteCount = score.LateNoteCount,
                InPitchNoteCount = score.InPitchNoteCount,
                HighNoteCount = score.HighNoteCount,
                LowNoteCount = score.LowNoteCount,
                MissedNoteCount = score.MissedNoteCount,
                UnclearPitchNoteCount = score.UnclearPitchNoteCount,
                ExtraNoteCount = score.ExtraNoteCount,
            });
        }

        var extras = results.Sum(item => (long)item.ExtraNoteCount);
        if (extras > int.MaxValue)
            throw new PracticeSessionValidationException("Tổng số nốt thừa vượt giới hạn lưu trữ.");

        return new SubmittedPracticeResult(receivedAt < session.StartedAt ? session.StartedAt : receivedAt,
            results.Sum(item => item.OnTimeNoteCount), results.Sum(item => item.InPitchNoteCount),
            results.Sum(item => item.MissedNoteCount), results.Sum(item => item.UnclearPitchNoteCount), (int)extras, results);
    }

    internal static SubmittedPracticeResult ReadLegacyResult(
        PracticeSession session, CompletePracticeSessionRequest request, DateTimeOffset receivedAt)
    {
        var total = session.TargetNoteCount;
        if (request.Measures is not null || request.TargetNoteCount != total || request.CompletedAt is not { } reportedAt ||
            request.MissedNoteCount is not int missed || missed < 0 || missed > total ||
            request.OnTimeNoteCount is not int onTime || onTime < 0 || onTime > total - missed ||
            request.UnclearPitchNoteCount is not int unclear || unclear < 0 || unclear > total - missed ||
            request.InPitchNoteCount is not int inPitch || inPitch < 0 || inPitch > total - missed - unclear ||
            request.ExtraNoteCount is not int extras || extras < 0)
            throw new PracticeSessionValidationException("Số nốt trong kết quả không hợp lệ.");

        var completedAt = reportedAt.ToUniversalTime();
        if (session.StartedAt - completedAt > LegacyClockTolerance || completedAt - receivedAt > LegacyClockTolerance)
            throw new PracticeSessionValidationException("Thời điểm hoàn thành lượt tập không hợp lệ.");

        return new SubmittedPracticeResult(completedAt, onTime, inPitch, missed, unclear, extras, []);
    }

    internal static (string Code, int Version) ParseVersionKey(string key)
    {
        var delimiter = key.IndexOf(':');
        if (delimiter <= 0 || !int.TryParse(key.AsSpan(delimiter + 1), NumberStyles.None, CultureInfo.InvariantCulture, out var version)
            || version <= 0)
            throw new PracticeSessionValidationException("Mã phiên bản không hợp lệ.");

        return (key[..delimiter], version);
    }

    internal static bool MatchesSavedResult(PracticeSession session, SubmittedPracticeResult submitted)
        => session.Status == PracticeSessionStatus.Completed
            && session.OnTimeNoteCount == submitted.OnTimeNoteCount
            && session.InPitchNoteCount == submitted.InPitchNoteCount
            && session.MissedNoteCount == submitted.MissedNoteCount
            && session.UnclearPitchNoteCount == submitted.UnclearPitchNoteCount
            && session.ExtraNoteCount == submitted.ExtraNoteCount
            && (session.ScorerVersion is not null || session.CompletedAt!.Value.ToUnixTimeMilliseconds() == submitted.CompletedAt.ToUnixTimeMilliseconds())
            && OrderedScores(session.Measures).SequenceEqual(OrderedScores(submitted.Measures));

    private static IEnumerable<PracticeMeasureScore> OrderedScores(IEnumerable<PracticeMeasureResult> results)
        => results.OrderBy(item => item.Measure).Select(item => new PracticeMeasureScore(
            item.Measure, item.TargetNoteCount, item.OnTimeNoteCount, item.EarlyNoteCount, item.LateNoteCount,
            item.InPitchNoteCount, item.HighNoteCount, item.LowNoteCount, item.MissedNoteCount,
            item.UnclearPitchNoteCount, item.ExtraNoteCount));

    internal static CompletedPracticeSession ToResult(PracticeSession session) => new(
        session.Id, session.SongVersion, session.InstrumentConfigVersion, session.Segment, session.TempoPercent,
        session.TargetNoteCount, session.OnTimeNoteCount, session.InPitchNoteCount, session.MissedNoteCount,
        session.UnclearPitchNoteCount, session.ExtraNoteCount, session.CompletedAt!.Value, session.StartedAt,
        session.ScorerVersion, OrderedScores(session.Measures).ToArray());
}

public sealed class PracticeSessionValidationException(string message) : Exception(message)
{
}

public sealed class PracticeSessionConflictException(string message) : Exception(message)
{
}
