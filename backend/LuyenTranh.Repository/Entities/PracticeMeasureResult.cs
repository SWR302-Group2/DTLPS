namespace LuyenTranh.Repository.Entities;

public sealed class PracticeMeasureResult
{
    public Guid SessionId { get; set; }
    public int Measure { get; set; }
    public int TargetNoteCount { get; set; }
    public int OnTimeNoteCount { get; set; }
    public int EarlyNoteCount { get; set; }
    public int LateNoteCount { get; set; }
    public int InPitchNoteCount { get; set; }
    public int HighNoteCount { get; set; }
    public int LowNoteCount { get; set; }
    public int MissedNoteCount { get; set; }
    public int UnclearPitchNoteCount { get; set; }
    public int ExtraNoteCount { get; set; }
}
