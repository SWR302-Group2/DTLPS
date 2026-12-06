using System.ComponentModel.DataAnnotations;

namespace DTLPS.Service.PracticeSessions;

public sealed record StartPracticeSessionRequest(
    [Required, StringLength(100)] string SongVersion,
    [Required, StringLength(100)] string InstrumentConfigVersion,
    [Required, StringLength(100)] string Segment,
    int TempoPercent);

public sealed record PracticeSessionStarted(Guid Id, int TargetNoteCount, DateTimeOffset StartedAt);

public sealed record CompletePracticeSessionRequest
{
    public required int TargetNoteCount { get; init; }
    public required int OnTimeNoteCount { get; init; }
    public required int InPitchNoteCount { get; init; }
    public required int MissedNoteCount { get; init; }
    public required int UnclearPitchNoteCount { get; init; }
    public required int ExtraNoteCount { get; init; }
    public required DateTimeOffset CompletedAt { get; init; }
}

public sealed record CompletedPracticeSession(
    Guid Id,
    string SongVersion,
    string InstrumentConfigVersion,
    string Segment,
    int TempoPercent,
    int TargetNoteCount,
    int OnTimeNoteCount,
    int InPitchNoteCount,
    int MissedNoteCount,
    int UnclearPitchNoteCount,
    int ExtraNoteCount,
    DateTimeOffset CompletedAt)
{
    public int OnTimePercent => Percent(OnTimeNoteCount);
    public int InPitchPercent => Percent(InPitchNoteCount);

    private int Percent(int count)
        => TargetNoteCount > 0 ? (int)Math.Round(100d * count / TargetNoteCount, MidpointRounding.AwayFromZero) : 0;
}
