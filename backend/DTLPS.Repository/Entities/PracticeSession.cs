namespace DTLPS.Repository.Entities;

/// <summary>Một lượt tập đã hoàn thành (spec mục 7.4). Id chính là mã lượt do máy chủ cấp.</summary>
public class PracticeSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public required string SongVersion { get; set; }
    public required string InstrumentConfigVersion { get; set; }
    public required string Segment { get; set; }
    public int TempoPercent { get; set; }
    public int TargetNoteCount { get; set; }
    public int OnTimeNoteCount { get; set; }
    public int InPitchNoteCount { get; set; }
    public int MissedNoteCount { get; set; }
    public int UnclearPitchNoteCount { get; set; }
    public int ExtraNoteCount { get; set; }
    public DateTimeOffset CompletedAt { get; set; }
}
