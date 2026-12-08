using LuyenTranh.Repository.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyenTranh.Repository.Configurations;

public class PracticeSessionConfiguration : IEntityTypeConfiguration<PracticeSession>
{
    public void Configure(EntityTypeBuilder<PracticeSession> builder)
    {
        builder.ToTable("practice_sessions", table =>
        {
            table.HasCheckConstraint("ck_practice_sessions_status", """
                status IN ('started','completed','abandoned','expired')
                AND (status = 'completed') = (completed_at IS NOT NULL)
                """);
            table.HasCheckConstraint("ck_practice_sessions_versioned", """
                scorer_version IS NULL OR (
                    song_version_id IS NOT NULL AND instrument_config_id IS NOT NULL AND segment_id IS NOT NULL
                    AND tempo_percent IN (75, 100) AND target_note_count > 0
                    AND (completed_at IS NULL OR completed_at >= started_at)
                    AND on_time_note_count >= 0 AND in_pitch_note_count >= 0 AND missed_note_count >= 0
                    AND unclear_pitch_note_count >= 0 AND extra_note_count >= 0
                    AND on_time_note_count::bigint + missed_note_count <= target_note_count
                    AND in_pitch_note_count::bigint + missed_note_count + unclear_pitch_note_count <= target_note_count
                )
                """);
        });

        // Khóa chính = mã lượt: ràng buộc duy nhất để mỗi lượt chỉ có một bản ghi.
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.Property(x => x.SongVersion).HasMaxLength(100);
        builder.Property(x => x.InstrumentConfigVersion).HasMaxLength(100);
        builder.Property(x => x.Segment).HasMaxLength(100);
        builder.Property(x => x.ScorerVersion).HasMaxLength(64);
        builder.Property(x => x.Status)
            .HasConversion(value => value.ToString().ToLowerInvariant(), value => Enum.Parse<PracticeSessionStatus>(value, true))
            .HasDefaultValue(PracticeSessionStatus.Started);

        builder.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Segment>().WithMany()
            .HasForeignKey(x => new { x.SegmentId, x.SongVersionId })
            .HasPrincipalKey(x => new { x.Id, x.SongVersionId }).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<SongVersionConfig>().WithMany()
            .HasForeignKey(x => new { x.SongVersionId, x.InstrumentConfigId }).OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.UserId, x.StartedAt, x.Id }).IsDescending(false, true, true)
            .HasFilter("status = 'completed'");
    }
}

public sealed class PracticeMeasureResultConfiguration : IEntityTypeConfiguration<PracticeMeasureResult>
{
    public void Configure(EntityTypeBuilder<PracticeMeasureResult> builder)
    {
        builder.ToTable("practice_measure_results", table => table.HasCheckConstraint("ck_practice_measure_results_counts", """
            measure >= 1 AND target_note_count >= 0 AND extra_note_count >= 0
            AND on_time_note_count >= 0 AND early_note_count >= 0 AND late_note_count >= 0 AND missed_note_count >= 0
            AND in_pitch_note_count >= 0 AND high_note_count >= 0 AND low_note_count >= 0 AND unclear_pitch_note_count >= 0
            AND on_time_note_count::bigint + early_note_count + late_note_count + missed_note_count = target_note_count
            AND in_pitch_note_count::bigint + high_note_count + low_note_count + unclear_pitch_note_count + missed_note_count = target_note_count
            """));
        builder.HasKey(x => new { x.SessionId, x.Measure });
        builder.HasOne<PracticeSession>().WithMany(x => x.Measures).HasForeignKey(x => x.SessionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
