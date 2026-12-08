using LuyenTranh.Repository.Entities;
using LuyenTranh.Service.PracticeSessions;
using Xunit;
using static LuyenTranh.Service.PracticeSessions.PracticeSessionService;

namespace LuyenTranh.Test.Service;

public sealed class PracticeSessionRulesTests
{
    private static readonly DateTimeOffset StartedAt = new(2026, 12, 6, 9, 0, 0, TimeSpan.Zero);
    private static readonly PracticeMeasureScore RightNote = new(
        Measure: 1, TargetNoteCount: 1, OnTimeNoteCount: 1, EarlyNoteCount: 0, LateNoteCount: 0,
        InPitchNoteCount: 1, HighNoteCount: 0, LowNoteCount: 0, MissedNoteCount: 0, UnclearPitchNoteCount: 0, ExtraNoteCount: 0);

    [Theory]
    [InlineData("goi-day-ho:1", "goi-day-ho", 1)]
    [InlineData("dan-tranh:20", "dan-tranh", 20)]
    public void ParseVersionKey_WhenValid_ReturnsCodeAndVersion(string input, string code, int version)
        => Assert.Equal((code, version), ParseVersionKey(input));

    [Theory]
    [InlineData("goi-day-ho")]
    [InlineData(":1")]
    [InlineData("goi-day-ho:-1")]
    [InlineData("goi-day-ho:0")]
    [InlineData("goi-day-ho:2147483648")]
    [InlineData("goi-day-ho:1:2")]
    public void ParseVersionKey_WhenInvalid_RejectsInput(string input)
        => Assert.Throws<PracticeSessionValidationException>(() => ParseVersionKey(input));

    [Theory]
    [InlineData(-1, 0)]
    [InlineData(60, 60)]
    public void ReadMeasureResults_WhenComplete_CalculatesTotalsAndUsesServerTime(int receivedSeconds, int completedSeconds)
    {
        var session = CreateSession(3);
        Dictionary<int, int> targets = new() { [1] = 0, [2] = 2, [3] = 1 };
        PracticeMeasureScore[] scores =
        [
            new(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2),
            new(2, 2, 1, 1, 0, 1, 0, 0, 0, 1, 0),
            new(3, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1),
        ];

        var result = ReadMeasureResults(session, scores, targets, StartedAt.AddSeconds(receivedSeconds));

        Assert.Equal(StartedAt.AddSeconds(completedSeconds), result.CompletedAt);
        Assert.Equal((1, 1, 1, 1, 3), (result.OnTimeNoteCount, result.InPitchNoteCount, result.MissedNoteCount,
            result.UnclearPitchNoteCount, result.ExtraNoteCount));
        Assert.Equal(3, result.Measures.Count);
        Assert.All(result.Measures, row => Assert.Equal(session.Id, row.SessionId));
        Assert.Equal(2, result.Measures[0].ExtraNoteCount);
        Assert.Equal(3, targets.Count);
    }

    [Fact]
    public void ReadMeasureResults_WhenMeasuresDoNotMatchCatalog_RejectsInput()
    {
        var session = CreateSession(2);
        Dictionary<int, int> targets = new() { [1] = 1, [2] = 1 };
        var second = RightNote with { Measure = 2 };
        PracticeMeasureScore?[][] invalid =
        [
            [RightNote],
            [null, second],
            [RightNote, RightNote],
            [RightNote with { Measure = 3 }, second],
            [RightNote with { TargetNoteCount = 2 }, second],
        ];

        Assert.All(invalid, scores => Assert.Throws<PracticeSessionValidationException>(() =>
            ReadMeasureResults(session, scores, targets, StartedAt)));
    }

    [Fact]
    public void ReadMeasureResults_WhenCountsAreNegativeUnbalancedOrOverflow_RejectsInput()
    {
        var session = CreateSession(2);
        Dictionary<int, int> targets = new() { [1] = 1, [2] = 1 };
        var second = RightNote with { Measure = 2 };
        PracticeMeasureScore[][] invalid =
        [
            [RightNote with { ExtraNoteCount = -1 }, second],
            [RightNote with { OnTimeNoteCount = 0 }, second],
            [RightNote with { EarlyNoteCount = 1 }, second],
            [RightNote with { LateNoteCount = int.MaxValue }, second],
            [RightNote with { InPitchNoteCount = 0 }, second],
            [RightNote with { HighNoteCount = 1 }, second],
            [RightNote with { ExtraNoteCount = int.MaxValue }, second with { ExtraNoteCount = 1 }],
        ];

        Assert.All(invalid, scores => Assert.Throws<PracticeSessionValidationException>(() =>
            ReadMeasureResults(session, scores, targets, StartedAt)));
    }

    [Fact]
    public void ReadLegacyResult_WhenQueuedBeforeMigration_PreservesCountsAndNormalizesTime()
    {
        var session = CreateSession(7);
        var result = ReadLegacyResult(session, LegacyScores(), StartedAt.AddHours(8));

        Assert.Equal(StartedAt.AddMinutes(2), result.CompletedAt);
        Assert.Equal(TimeSpan.Zero, result.CompletedAt.Offset);
        Assert.Equal((5, 4, 1, 1, 2), (result.OnTimeNoteCount, result.InPitchNoteCount, result.MissedNoteCount,
            result.UnclearPitchNoteCount, result.ExtraNoteCount));
        Assert.Empty(result.Measures);
    }

    [Fact]
    public void ReadLegacyResult_WhenCountsAreMissingOrInconsistent_RejectsInput()
    {
        var session = CreateSession(7);
        var request = LegacyScores();
        CompletePracticeSessionRequest[] invalid =
        [
            request with { Measures = [RightNote] },
            request with { TargetNoteCount = 6 },
            request with { CompletedAt = null },
            request with { MissedNoteCount = 8 },
            request with { OnTimeNoteCount = 7 },
            request with { UnclearPitchNoteCount = 7 },
            request with { InPitchNoteCount = 6 },
            request with { ExtraNoteCount = null },
        ];

        Assert.All(invalid, scores => Assert.Throws<PracticeSessionValidationException>(() =>
            ReadLegacyResult(session, scores, StartedAt.AddHours(8))));
    }

    [Theory]
    [InlineData(-300, true)]
    [InlineData(-301, false)]
    [InlineData(900, true)]
    [InlineData(901, false)]
    public void ReadLegacyResult_EnforcesClockTolerance(int secondsSinceStart, bool accepted)
    {
        var session = CreateSession(7);
        var clientTime = StartedAt.AddSeconds(secondsSinceStart);
        var request = LegacyScores() with { CompletedAt = clientTime };
        var serverTime = StartedAt.AddMinutes(10);

        if (accepted)
            Assert.Equal(clientTime, ReadLegacyResult(session, request, serverTime).CompletedAt);
        else
            Assert.Throws<PracticeSessionValidationException>(() => ReadLegacyResult(session, request, serverTime));
    }

    [Fact]
    public void MatchesSavedResult_WhenMeasureDetailsChangeWithIdenticalTotals_ReturnsFalse()
    {
        var session = CreateSession(2);
        session.ScorerVersion = "dsp-v1";
        session.OnTimeNoteCount = 1;
        session.InPitchNoteCount = 1;
        Dictionary<int, int> targets = new() { [1] = 1, [2] = 1 };
        var lateAndHigh = RightNote with
        {
            Measure = 2, OnTimeNoteCount = 0, LateNoteCount = 1, InPitchNoteCount = 0, HighNoteCount = 1,
        };
        var original = ReadMeasureResults(session, [RightNote, lateAndHigh], targets, StartedAt);
        foreach (var measure in original.Measures)
            session.Measures.Add(measure);

        var reordered = ReadMeasureResults(session, [lateAndHigh, RightNote], targets, StartedAt.AddMinutes(1));
        Assert.True(MatchesSavedResult(session, reordered));

        var reversed = ReadMeasureResults(session, [lateAndHigh with { Measure = 1 }, RightNote with { Measure = 2 }],
            targets, StartedAt);
        Assert.Equal(original.OnTimeNoteCount, reversed.OnTimeNoteCount);
        Assert.Equal(original.InPitchNoteCount, reversed.InPitchNoteCount);
        Assert.False(MatchesSavedResult(session, reversed));

        session.Status = PracticeSessionStatus.Abandoned;
        Assert.False(MatchesSavedResult(session, original));
    }

    [Fact]
    public void MatchesSavedResult_WhenLegacyTimestampOrTotalsDiffer_ReturnsFalse()
    {
        var session = CreateSession(7);
        session.OnTimeNoteCount = 5;
        session.InPitchNoteCount = 4;
        session.MissedNoteCount = 1;
        session.UnclearPitchNoteCount = 1;
        session.ExtraNoteCount = 2;
        var result = ReadLegacyResult(session, LegacyScores(), StartedAt.AddHours(2));
        session.CompletedAt = result.CompletedAt;

        Assert.True(MatchesSavedResult(session, result));
        Assert.False(MatchesSavedResult(session, result with { CompletedAt = result.CompletedAt.AddMilliseconds(1) }));
        Assert.False(MatchesSavedResult(session, result with { ExtraNoteCount = 3 }));
    }

    [Theory]
    [InlineData(8, 1, 3, 13, 38)]
    [InlineData(0, 0, 0, 0, 0)]
    public void ToResult_RoundsPercentagesAndReturnsMeasuresInOrder(int total, int onTime, int inPitch, int rhythmPercent, int pitchPercent)
    {
        var session = CreateSession(total);
        session.OnTimeNoteCount = onTime;
        session.InPitchNoteCount = inPitch;
        session.Measures.Add(new PracticeMeasureResult { Measure = 2 });
        session.Measures.Add(new PracticeMeasureResult { Measure = 1 });

        var result = ToResult(session);

        Assert.Equal(session.Id, result.Id);
        Assert.Equal(StartedAt, result.StartedAt);
        Assert.Equal(rhythmPercent, result.OnTimePercent);
        Assert.Equal(pitchPercent, result.InPitchPercent);
        Assert.Equal(new[] { 1, 2 }, result.Measures.Select(measure => measure.Measure));
    }

    private static PracticeSession CreateSession(int target) => new()
    {
        Id = Guid.NewGuid(), UserId = Guid.NewGuid(), SongVersion = "goi-day-ho:1", InstrumentConfigVersion = "dan-tranh:1",
        Segment = "cau-1", TempoPercent = 75, TargetNoteCount = target, StartedAt = StartedAt, CompletedAt = StartedAt,
        Status = PracticeSessionStatus.Completed,
    };

    private static CompletePracticeSessionRequest LegacyScores() => new()
    {
        TargetNoteCount = 7, OnTimeNoteCount = 5, InPitchNoteCount = 4, MissedNoteCount = 1,
        UnclearPitchNoteCount = 1, ExtraNoteCount = 2, CompletedAt = StartedAt.AddMinutes(2).ToOffset(TimeSpan.FromHours(7)),
    };
}
