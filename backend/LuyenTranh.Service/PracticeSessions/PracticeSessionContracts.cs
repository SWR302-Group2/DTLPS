using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace LuyenTranh.Service.PracticeSessions;

public sealed record StartPracticeSessionRequest(
    [Required, StringLength(100)] string SongVersion,
    [Required, StringLength(100)] string InstrumentConfigVersion,
    [Required, StringLength(100)] string Segment,
    int TempoPercent,
    [Required, StringLength(64)] string ScorerVersion = "dsp-v1");

public sealed record PracticeSessionStarted(Guid Id, int TargetNoteCount, DateTimeOffset StartedAt);

public sealed record CompletePracticeSessionRequest
{
    public PracticeMeasureScore?[]? Measures { get; init; }

    // Hàng đợi của lượt đã cấp trước migration vẫn gửi tổng kết cũ.
    public int? TargetNoteCount { get; init; }
    public int? OnTimeNoteCount { get; init; }
    public int? InPitchNoteCount { get; init; }
    public int? MissedNoteCount { get; init; }
    public int? UnclearPitchNoteCount { get; init; }
    public int? ExtraNoteCount { get; init; }
    public DateTimeOffset? CompletedAt { get; init; }
}

public sealed record PracticeMeasureScore(
    [property: JsonRequired] int Measure,
    [property: JsonRequired] int TargetNoteCount,
    [property: JsonRequired] int OnTimeNoteCount,
    [property: JsonRequired] int EarlyNoteCount,
    [property: JsonRequired] int LateNoteCount,
    [property: JsonRequired] int InPitchNoteCount,
    [property: JsonRequired] int HighNoteCount,
    [property: JsonRequired] int LowNoteCount,
    [property: JsonRequired] int MissedNoteCount,
    [property: JsonRequired] int UnclearPitchNoteCount,
    [property: JsonRequired] int ExtraNoteCount);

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
    DateTimeOffset CompletedAt,
    DateTimeOffset StartedAt,
    string? ScorerVersion,
    IReadOnlyList<PracticeMeasureScore> Measures)
{
    public int OnTimePercent => Percent(OnTimeNoteCount);
    public int InPitchPercent => Percent(InPitchNoteCount);

    private int Percent(int count)
        => TargetNoteCount > 0 ? (int)Math.Round(100d * count / TargetNoteCount, MidpointRounding.AwayFromZero) : 0;
}
