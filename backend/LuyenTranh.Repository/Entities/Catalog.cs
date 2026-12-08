namespace LuyenTranh.Repository.Entities;

internal sealed class Song
{
    public Guid Id { get; set; }
    public required string Code { get; set; }
    public required string Title { get; set; }
}

internal sealed class SongVersion
{
    public Guid Id { get; set; }
    public Guid SongId { get; set; }
    public int Version { get; set; }
    public required string Source { get; set; }
    public string? Rights { get; set; }
    public int BeatsPerBar { get; set; }
    public int TempoBpm { get; set; }
    public int MeasureCount { get; set; }
    public string Status { get; set; } = "draft";
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
}

internal sealed class Segment
{
    public Guid Id { get; set; }
    public Guid SongVersionId { get; set; }
    public required string Code { get; set; }
    public required string Label { get; set; }
    public int StartMeasure { get; set; }
    public int EndMeasure { get; set; }
}

internal sealed class SongNote
{
    public Guid Id { get; set; }
    public Guid SongVersionId { get; set; }
    public required string Code { get; set; }
    public int Measure { get; set; }
    public decimal BeatStart { get; set; }
    public decimal DurationBeats { get; set; }
    public string? Symbol { get; set; }
    public int? Octave { get; set; }
}

internal sealed class Instrument
{
    public Guid Id { get; set; }
    public required string Code { get; set; }
    public required string Name { get; set; }
}

internal sealed class InstrumentConfig
{
    public Guid Id { get; set; }
    public Guid InstrumentId { get; set; }
    public int Version { get; set; }
    public required string Name { get; set; }
    public string Status { get; set; } = "draft";
    public Guid? ApprovedBy { get; set; }
    public DateTimeOffset? ApprovedAt { get; set; }
}

internal sealed class StringMapping
{
    public Guid InstrumentConfigId { get; set; }
    public required string Symbol { get; set; }
    public int Octave { get; set; }
    public int? StringNo { get; set; }
    public decimal TargetHz { get; set; }
    public bool IsReference { get; set; }
}

internal sealed class SongVersionConfig
{
    public Guid SongVersionId { get; set; }
    public Guid InstrumentConfigId { get; set; }
    public string Status { get; set; } = "draft";
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
}
