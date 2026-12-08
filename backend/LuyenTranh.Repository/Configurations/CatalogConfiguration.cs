using LuyenTranh.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyenTranh.Repository.Configurations;

internal static class CatalogConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var users = model.Entity<User>();
        users.ToTable("users", table => table.HasCheckConstraint("ck_users_role", "role IN ('learner','reviewer','admin')"));
        users.Property(user => user.Role).HasDefaultValue("learner");

        var songs = model.Entity<Song>();
        songs.ToTable("songs");
        songs.HasIndex(song => song.Code).IsUnique();

        var versions = model.Entity<SongVersion>();
        versions.ToTable("song_versions", table => table.HasCheckConstraint("ck_song_versions_content", """
            version > 0 AND measure_count > 0 AND tempo_bpm > 0 AND beats_per_bar IN (2, 4)
            AND status IN ('draft','approved','published','retired')
            AND (reviewed_by IS NULL) = (reviewed_at IS NULL)
            """));
        versions.HasIndex(version => new { version.SongId, version.Version }).IsUnique();
        versions.HasOne<Song>().WithMany().HasForeignKey(version => version.SongId).OnDelete(DeleteBehavior.Restrict);
        versions.HasOne<User>().WithMany().HasForeignKey(version => version.ReviewedBy).OnDelete(DeleteBehavior.Restrict);

        var segments = model.Entity<Segment>();
        segments.ToTable("segments", table => table.HasCheckConstraint("ck_segments_measures", "start_measure >= 1 AND end_measure >= start_measure"));
        segments.HasIndex(segment => new { segment.SongVersionId, segment.Code }).IsUnique();
        segments.HasAlternateKey(segment => new { segment.Id, segment.SongVersionId });
        segments.HasOne<SongVersion>().WithMany().HasForeignKey(segment => segment.SongVersionId).OnDelete(DeleteBehavior.Cascade);

        var notes = model.Entity<SongNote>();
        notes.ToTable("notes", table => table.HasCheckConstraint("ck_notes_notation", """
            measure >= 1 AND beat_start >= 0 AND duration_beats > 0
            AND (symbol IS NULL) = (octave IS NULL) AND symbol IN ('ho','xu','xang','xe','cong') IS NOT FALSE
            """));
        notes.HasIndex(note => new { note.SongVersionId, note.Measure, note.BeatStart }).IsUnique();
        notes.HasIndex(note => new { note.SongVersionId, note.Code }).IsUnique();
        notes.Property(note => note.BeatStart).HasPrecision(6, 3);
        notes.Property(note => note.DurationBeats).HasPrecision(6, 3);
        notes.HasOne<SongVersion>().WithMany().HasForeignKey(note => note.SongVersionId).OnDelete(DeleteBehavior.Cascade);

        var instruments = model.Entity<Instrument>();
        instruments.ToTable("instruments");
        instruments.HasIndex(instrument => instrument.Code).IsUnique();

        var configs = model.Entity<InstrumentConfig>();
        configs.ToTable("instrument_configs", table => table.HasCheckConstraint("ck_instrument_configs_content", """
            version > 0 AND status IN ('draft','approved','published','retired')
            AND (approved_by IS NULL) = (approved_at IS NULL)
            """));
        configs.HasIndex(config => new { config.InstrumentId, config.Version }).IsUnique();
        configs.HasOne<Instrument>().WithMany().HasForeignKey(config => config.InstrumentId).OnDelete(DeleteBehavior.Restrict);
        configs.HasOne<User>().WithMany().HasForeignKey(config => config.ApprovedBy).OnDelete(DeleteBehavior.Restrict);

        var strings = model.Entity<StringMapping>();
        strings.ToTable("string_mappings", table => table.HasCheckConstraint("ck_string_mappings_pitch", """
            target_hz > 0 AND (string_no IS NULL OR string_no >= 1) AND symbol IN ('ho','xu','xang','xe','cong')
            """));
        strings.HasKey(mapping => new { mapping.InstrumentConfigId, mapping.Symbol, mapping.Octave });
        strings.HasIndex(mapping => new { mapping.InstrumentConfigId, mapping.StringNo }).IsUnique();
        strings.HasIndex(mapping => mapping.InstrumentConfigId).IsUnique().HasFilter("is_reference");
        strings.Property(mapping => mapping.TargetHz).HasPrecision(8, 3);
        strings.HasOne<InstrumentConfig>().WithMany().HasForeignKey(mapping => mapping.InstrumentConfigId).OnDelete(DeleteBehavior.Cascade);

        var pairs = model.Entity<SongVersionConfig>();
        pairs.ToTable("song_version_configs", table => table.HasCheckConstraint("ck_song_version_configs_status", """
            status IN ('draft','verified','published','retired') AND (reviewed_by IS NULL) = (reviewed_at IS NULL)
            """));
        pairs.HasKey(pair => new { pair.SongVersionId, pair.InstrumentConfigId });
        pairs.HasOne<SongVersion>().WithMany().HasForeignKey(pair => pair.SongVersionId).OnDelete(DeleteBehavior.Cascade);
        pairs.HasOne<InstrumentConfig>().WithMany().HasForeignKey(pair => pair.InstrumentConfigId).OnDelete(DeleteBehavior.Restrict);
        pairs.HasOne<User>().WithMany().HasForeignKey(pair => pair.ReviewedBy).OnDelete(DeleteBehavior.Restrict);
    }
}
