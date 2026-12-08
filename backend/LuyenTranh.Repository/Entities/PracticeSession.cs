namespace LuyenTranh.Repository.Entities;

/// <summary>Lượt tập có mã do máy chủ cấp. CompletedAt được ghi khi nhận kết quả.</summary>
public class PracticeSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public required string SongVersion { get; set; }
    public required string InstrumentConfigVersion { get; set; }
    public required string Segment { get; set; }
    public Guid? SongVersionId { get; set; }
    public Guid? InstrumentConfigId { get; set; }
    public Guid? SegmentId { get; set; }
    public string? ScorerVersion { get; set; }
    public PracticeSessionStatus Status { get; set; }
    public int TempoPercent { get; set; }
    public int TargetNoteCount { get; set; }
    public int OnTimeNoteCount { get; set; }
    public int InPitchNoteCount { get; set; }
    public int MissedNoteCount { get; set; }
    public int UnclearPitchNoteCount { get; set; }
    public int ExtraNoteCount { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public ICollection<PracticeMeasureResult> Measures { get; } = new List<PracticeMeasureResult>();
}

public enum PracticeSessionStatus { Started, Completed, Abandoned, Expired }
