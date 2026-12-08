using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyenTranh.Repository.Migrations
{
    /// <inheritdoc />
    public partial class VersionPracticeCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_practice_sessions_UserId_CompletedAt",
                table: "practice_sessions");

            migrationBuilder.RenameColumn(
                name: "Segment",
                table: "practice_sessions",
                newName: "segment");

            migrationBuilder.RenameColumn(
                name: "Id",
                table: "practice_sessions",
                newName: "id");

            migrationBuilder.RenameColumn(
                name: "UserId",
                table: "practice_sessions",
                newName: "user_id");

            migrationBuilder.RenameColumn(
                name: "UnclearPitchNoteCount",
                table: "practice_sessions",
                newName: "unclear_pitch_note_count");

            migrationBuilder.RenameColumn(
                name: "TempoPercent",
                table: "practice_sessions",
                newName: "tempo_percent");

            migrationBuilder.RenameColumn(
                name: "TargetNoteCount",
                table: "practice_sessions",
                newName: "target_note_count");

            migrationBuilder.RenameColumn(
                name: "StartedAt",
                table: "practice_sessions",
                newName: "started_at");

            migrationBuilder.RenameColumn(
                name: "SongVersion",
                table: "practice_sessions",
                newName: "song_version");

            migrationBuilder.RenameColumn(
                name: "OnTimeNoteCount",
                table: "practice_sessions",
                newName: "on_time_note_count");

            migrationBuilder.RenameColumn(
                name: "MissedNoteCount",
                table: "practice_sessions",
                newName: "missed_note_count");

            migrationBuilder.RenameColumn(
                name: "InstrumentConfigVersion",
                table: "practice_sessions",
                newName: "instrument_config_version");

            migrationBuilder.RenameColumn(
                name: "InPitchNoteCount",
                table: "practice_sessions",
                newName: "in_pitch_note_count");

            migrationBuilder.RenameColumn(
                name: "ExtraNoteCount",
                table: "practice_sessions",
                newName: "extra_note_count");

            migrationBuilder.RenameColumn(
                name: "CompletedAt",
                table: "practice_sessions",
                newName: "completed_at");

            migrationBuilder.AddColumn<Guid>(
                name: "instrument_config_id",
                table: "practice_sessions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "scorer_version",
                table: "practice_sessions",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "segment_id",
                table: "practice_sessions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "song_version_id",
                table: "practice_sessions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "status",
                table: "practice_sessions",
                type: "text",
                nullable: false,
                defaultValue: "started");

            migrationBuilder.CreateTable(
                name: "instruments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_instruments", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "practice_measure_results",
                columns: table => new
                {
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    measure = table.Column<int>(type: "integer", nullable: false),
                    target_note_count = table.Column<int>(type: "integer", nullable: false),
                    on_time_note_count = table.Column<int>(type: "integer", nullable: false),
                    early_note_count = table.Column<int>(type: "integer", nullable: false),
                    late_note_count = table.Column<int>(type: "integer", nullable: false),
                    in_pitch_note_count = table.Column<int>(type: "integer", nullable: false),
                    high_note_count = table.Column<int>(type: "integer", nullable: false),
                    low_note_count = table.Column<int>(type: "integer", nullable: false),
                    missed_note_count = table.Column<int>(type: "integer", nullable: false),
                    unclear_pitch_note_count = table.Column<int>(type: "integer", nullable: false),
                    extra_note_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_measure_results", x => new { x.session_id, x.measure });
                    table.CheckConstraint("ck_practice_measure_results_counts", "measure >= 1 AND target_note_count >= 0 AND extra_note_count >= 0\r\nAND on_time_note_count >= 0 AND early_note_count >= 0 AND late_note_count >= 0 AND missed_note_count >= 0\r\nAND in_pitch_note_count >= 0 AND high_note_count >= 0 AND low_note_count >= 0 AND unclear_pitch_note_count >= 0\r\nAND on_time_note_count::bigint + early_note_count + late_note_count + missed_note_count = target_note_count\r\nAND in_pitch_note_count::bigint + high_note_count + low_note_count + unclear_pitch_note_count + missed_note_count = target_note_count");
                    table.ForeignKey(
                        name: "FK_practice_measure_results_practice_sessions_session_id",
                        column: x => x.session_id,
                        principalTable: "practice_sessions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "songs",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_songs", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    role = table.Column<string>(type: "text", nullable: false, defaultValue: "learner")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_users", x => x.id);
                    table.CheckConstraint("ck_users_role", "role IN ('learner','reviewer','admin')");
                });

            migrationBuilder.CreateTable(
                name: "instrument_configs",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    instrument_id = table.Column<Guid>(type: "uuid", nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    approved_by = table.Column<Guid>(type: "uuid", nullable: true),
                    approved_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_instrument_configs", x => x.id);
                    table.CheckConstraint("ck_instrument_configs_content", "version > 0 AND status IN ('draft','approved','published','retired')\nAND (approved_by IS NULL) = (approved_at IS NULL)");
                    table.ForeignKey(
                        name: "FK_instrument_configs_instruments_instrument_id",
                        column: x => x.instrument_id,
                        principalTable: "instruments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_instrument_configs_users_approved_by",
                        column: x => x.approved_by,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "song_versions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    song_id = table.Column<Guid>(type: "uuid", nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    source = table.Column<string>(type: "text", nullable: false),
                    rights = table.Column<string>(type: "text", nullable: true),
                    beats_per_bar = table.Column<int>(type: "integer", nullable: false),
                    tempo_bpm = table.Column<int>(type: "integer", nullable: false),
                    measure_count = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    reviewed_by = table.Column<Guid>(type: "uuid", nullable: true),
                    reviewed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_song_versions", x => x.id);
                    table.CheckConstraint("ck_song_versions_content", "version > 0 AND measure_count > 0 AND tempo_bpm > 0 AND beats_per_bar IN (2, 4)\nAND status IN ('draft','approved','published','retired')\nAND (reviewed_by IS NULL) = (reviewed_at IS NULL)");
                    table.ForeignKey(
                        name: "FK_song_versions_songs_song_id",
                        column: x => x.song_id,
                        principalTable: "songs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_song_versions_users_reviewed_by",
                        column: x => x.reviewed_by,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "string_mappings",
                columns: table => new
                {
                    instrument_config_id = table.Column<Guid>(type: "uuid", nullable: false),
                    symbol = table.Column<string>(type: "text", nullable: false),
                    octave = table.Column<int>(type: "integer", nullable: false),
                    string_no = table.Column<int>(type: "integer", nullable: true),
                    target_hz = table.Column<decimal>(type: "numeric(8,3)", precision: 8, scale: 3, nullable: false),
                    is_reference = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_string_mappings", x => new { x.instrument_config_id, x.symbol, x.octave });
                    table.CheckConstraint("ck_string_mappings_pitch", "target_hz > 0 AND (string_no IS NULL OR string_no >= 1) AND symbol IN ('ho','xu','xang','xe','cong')");
                    table.ForeignKey(
                        name: "FK_string_mappings_instrument_configs_instrument_config_id",
                        column: x => x.instrument_config_id,
                        principalTable: "instrument_configs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "notes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    song_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    measure = table.Column<int>(type: "integer", nullable: false),
                    beat_start = table.Column<decimal>(type: "numeric(6,3)", precision: 6, scale: 3, nullable: false),
                    duration_beats = table.Column<decimal>(type: "numeric(6,3)", precision: 6, scale: 3, nullable: false),
                    symbol = table.Column<string>(type: "text", nullable: true),
                    octave = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_notes", x => x.id);
                    table.CheckConstraint("ck_notes_notation", "measure >= 1 AND beat_start >= 0 AND duration_beats > 0\nAND (symbol IS NULL) = (octave IS NULL) AND symbol IN ('ho','xu','xang','xe','cong') IS NOT FALSE");
                    table.ForeignKey(
                        name: "FK_notes_song_versions_song_version_id",
                        column: x => x.song_version_id,
                        principalTable: "song_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "segments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    song_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    label = table.Column<string>(type: "text", nullable: false),
                    start_measure = table.Column<int>(type: "integer", nullable: false),
                    end_measure = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_segments", x => x.id);
                    table.UniqueConstraint("AK_segments_id_song_version_id", x => new { x.id, x.song_version_id });
                    table.CheckConstraint("ck_segments_measures", "start_measure >= 1 AND end_measure >= start_measure");
                    table.ForeignKey(
                        name: "FK_segments_song_versions_song_version_id",
                        column: x => x.song_version_id,
                        principalTable: "song_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "song_version_configs",
                columns: table => new
                {
                    song_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    instrument_config_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    reviewed_by = table.Column<Guid>(type: "uuid", nullable: true),
                    reviewed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_song_version_configs", x => new { x.song_version_id, x.instrument_config_id });
                    table.CheckConstraint("ck_song_version_configs_status", "status IN ('draft','verified','published','retired') AND (reviewed_by IS NULL) = (reviewed_at IS NULL)");
                    table.ForeignKey(
                        name: "FK_song_version_configs_instrument_configs_instrument_config_id",
                        column: x => x.instrument_config_id,
                        principalTable: "instrument_configs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_song_version_configs_song_versions_song_version_id",
                        column: x => x.song_version_id,
                        principalTable: "song_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_song_version_configs_users_reviewed_by",
                        column: x => x.reviewed_by,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.Sql("""
                UPDATE practice_sessions SET status = 'completed' WHERE completed_at IS NOT NULL;
                INSERT INTO users (id) SELECT DISTINCT user_id FROM practice_sessions;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_practice_sessions_segment_id_song_version_id",
                table: "practice_sessions",
                columns: new[] { "segment_id", "song_version_id" });

            migrationBuilder.CreateIndex(
                name: "IX_practice_sessions_song_version_id_instrument_config_id",
                table: "practice_sessions",
                columns: new[] { "song_version_id", "instrument_config_id" });

            migrationBuilder.CreateIndex(
                name: "IX_practice_sessions_user_id_started_at_id",
                table: "practice_sessions",
                columns: new[] { "user_id", "started_at", "id" },
                descending: new[] { false, true, true },
                filter: "status = 'completed'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_sessions_status",
                table: "practice_sessions",
                sql: "status IN ('started','completed','abandoned','expired')\r\nAND (status = 'completed') = (completed_at IS NOT NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_practice_sessions_versioned",
                table: "practice_sessions",
                sql: "scorer_version IS NULL OR (\r\n    song_version_id IS NOT NULL AND instrument_config_id IS NOT NULL AND segment_id IS NOT NULL\r\n    AND tempo_percent IN (75, 100) AND target_note_count > 0\r\n    AND (completed_at IS NULL OR completed_at >= started_at)\r\n    AND on_time_note_count >= 0 AND in_pitch_note_count >= 0 AND missed_note_count >= 0\r\n    AND unclear_pitch_note_count >= 0 AND extra_note_count >= 0\r\n    AND on_time_note_count::bigint + missed_note_count <= target_note_count\r\n    AND in_pitch_note_count::bigint + missed_note_count + unclear_pitch_note_count <= target_note_count\r\n)");

            migrationBuilder.CreateIndex(
                name: "IX_instrument_configs_approved_by",
                table: "instrument_configs",
                column: "approved_by");

            migrationBuilder.CreateIndex(
                name: "IX_instrument_configs_instrument_id_version",
                table: "instrument_configs",
                columns: new[] { "instrument_id", "version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_instruments_code",
                table: "instruments",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_notes_song_version_id_code",
                table: "notes",
                columns: new[] { "song_version_id", "code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_notes_song_version_id_measure_beat_start",
                table: "notes",
                columns: new[] { "song_version_id", "measure", "beat_start" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_segments_song_version_id_code",
                table: "segments",
                columns: new[] { "song_version_id", "code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_song_version_configs_instrument_config_id",
                table: "song_version_configs",
                column: "instrument_config_id");

            migrationBuilder.CreateIndex(
                name: "IX_song_version_configs_reviewed_by",
                table: "song_version_configs",
                column: "reviewed_by");

            migrationBuilder.CreateIndex(
                name: "IX_song_versions_reviewed_by",
                table: "song_versions",
                column: "reviewed_by");

            migrationBuilder.CreateIndex(
                name: "IX_song_versions_song_id_version",
                table: "song_versions",
                columns: new[] { "song_id", "version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_songs_code",
                table: "songs",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_string_mappings_instrument_config_id",
                table: "string_mappings",
                column: "instrument_config_id",
                unique: true,
                filter: "is_reference");

            migrationBuilder.CreateIndex(
                name: "IX_string_mappings_instrument_config_id_string_no",
                table: "string_mappings",
                columns: new[] { "instrument_config_id", "string_no" },
                unique: true);

            SeedPrototypeCatalog(migrationBuilder);
            migrationBuilder.Sql("""
                UPDATE practice_sessions ps
                SET song_version_id = version.id, segment_id = segment.id, instrument_config_id = config.id
                FROM song_versions version
                JOIN songs song ON song.id = version.song_id
                JOIN segments segment ON segment.song_version_id = version.id
                JOIN song_version_configs pair ON pair.song_version_id = version.id
                JOIN instrument_configs config ON config.id = pair.instrument_config_id
                JOIN instruments instrument ON instrument.id = config.instrument_id
                WHERE ps.song_version = song.code || ':' || version.version::text
                  AND ps.segment = segment.code
                  AND ps.instrument_config_version = instrument.code || ':' || config.version::text;
                """);

            migrationBuilder.AddForeignKey(
                name: "FK_practice_sessions_segments_segment_id_song_version_id",
                table: "practice_sessions",
                columns: new[] { "segment_id", "song_version_id" },
                principalTable: "segments",
                principalColumns: new[] { "id", "song_version_id" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_practice_sessions_song_version_configs_song_version_id_inst~",
                table: "practice_sessions",
                columns: new[] { "song_version_id", "instrument_config_id" },
                principalTable: "song_version_configs",
                principalColumns: new[] { "song_version_id", "instrument_config_id" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_practice_sessions_users_user_id",
                table: "practice_sessions",
                column: "user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);

            LockPublishedCatalog(migrationBuilder);
        }

        private static void SeedPrototypeCatalog(MigrationBuilder migrationBuilder)
        {
            // shortcut: Nạp snapshot thử nghiệm một lần. Thêm bộ nạp riêng khi biên soạn phiên bản mới.
            using var stream = typeof(VersionPracticeCatalog).Assembly.GetManifestResourceStream("LuyenTranh.PrototypeV1.json")
                ?? throw new InvalidOperationException("Missing luyen-tranh prototype catalog.");
            using var reader = new StreamReader(stream);
            var json = reader.ReadToEnd().Replace("'", "''", StringComparison.Ordinal);
            string[] tables =
            [
                "songs", "song_versions", "segments", "notes", "instruments", "instrument_configs",
                "string_mappings", "song_version_configs",
            ];
            var inserts = string.Join(Environment.NewLine, tables.Select(table => $"""
                INSERT INTO {table}
                SELECT seed_row.*
                FROM luyen_tranh_prototype_seed
                CROSS JOIN LATERAL jsonb_populate_recordset(NULL::{table}, body -> '{table}') AS seed_row;
                """));

            migrationBuilder.Sql($"""
                CREATE TEMP TABLE luyen_tranh_prototype_seed ON COMMIT DROP AS SELECT '{json}'::jsonb AS body;
                {inserts}
                """);
        }

        private static void LockPublishedCatalog(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE FUNCTION dtlps_lock_catalog_version() RETURNS trigger LANGUAGE plpgsql AS $fn$
                BEGIN
                    IF OLD.status <> 'draft' THEN
                        IF TG_OP = 'DELETE' THEN
                            RAISE EXCEPTION 'Only draft catalog versions can be deleted' USING ERRCODE = '23514';
                        END IF;
                        IF NEW.status = 'draft'
                            OR (to_jsonb(OLD) - ARRAY['status','reviewed_by','reviewed_at','approved_by','approved_at'])
                            IS DISTINCT FROM (to_jsonb(NEW) - ARRAY['status','reviewed_by','reviewed_at','approved_by','approved_at']) THEN
                            RAISE EXCEPTION 'Catalog version content is locked' USING ERRCODE = '23514';
                        END IF;
                    END IF;
                    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
                    RETURN NEW;
                END;
                $fn$;

                CREATE FUNCTION dtlps_lock_catalog_children() RETURNS trigger LANGUAGE plpgsql AS $fn$
                DECLARE
                    old_parent uuid;
                    new_parent uuid;
                    parent_id uuid;
                    parent_status text;
                BEGIN
                    IF TG_OP <> 'INSERT' THEN old_parent := (to_jsonb(OLD) ->> TG_ARGV[1])::uuid; END IF;
                    IF TG_OP <> 'DELETE' THEN new_parent := (to_jsonb(NEW) ->> TG_ARGV[1])::uuid; END IF;
                    FOR parent_id IN
                        SELECT DISTINCT parent FROM unnest(ARRAY[old_parent, new_parent]) parent
                        WHERE parent IS NOT NULL ORDER BY parent
                    LOOP
                        EXECUTE format('SELECT status FROM %I.%I WHERE id = $1 FOR SHARE', TG_TABLE_SCHEMA, TG_ARGV[0])
                            INTO parent_status USING parent_id;
                        IF parent_status <> 'draft' THEN
                            RAISE EXCEPTION 'Catalog version content is locked' USING ERRCODE = '23514';
                        END IF;
                    END LOOP;
                    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
                    RETURN NEW;
                END;
                $fn$;

                CREATE FUNCTION dtlps_check_published_pair() RETURNS trigger LANGUAGE plpgsql AS $fn$
                DECLARE
                    song_status text;
                    config_status text;
                BEGIN
                    IF NEW.status IN ('verified', 'published') AND NOT EXISTS (
                        SELECT 1 FROM users WHERE id = NEW.reviewed_by AND role IN ('reviewer', 'admin')
                    ) THEN
                        RAISE EXCEPTION 'Song/config pair requires a reviewer' USING ERRCODE = '23514';
                    END IF;
                    IF NEW.status <> 'published' THEN RETURN NEW; END IF;

                    SELECT status INTO song_status FROM song_versions WHERE id = NEW.song_version_id FOR SHARE;
                    SELECT status INTO config_status FROM instrument_configs WHERE id = NEW.instrument_config_id FOR SHARE;
                    IF song_status IS DISTINCT FROM 'published' OR config_status IS DISTINCT FROM 'published' OR EXISTS (
                        SELECT 1 FROM notes n
                        WHERE n.song_version_id = NEW.song_version_id AND n.symbol IS NOT NULL
                          AND NOT EXISTS (
                              SELECT 1 FROM string_mappings m
                              WHERE m.instrument_config_id = NEW.instrument_config_id
                                AND m.symbol = n.symbol AND m.octave = n.octave
                          )
                    ) THEN
                        RAISE EXCEPTION 'Published pair requires a published song and playable instrument configuration' USING ERRCODE = '23514';
                    END IF;
                    RETURN NEW;
                END;
                $fn$;

                CREATE TRIGGER trg_song_versions_lock BEFORE UPDATE OR DELETE ON song_versions
                    FOR EACH ROW EXECUTE FUNCTION dtlps_lock_catalog_version();
                CREATE TRIGGER trg_instrument_configs_lock BEFORE UPDATE OR DELETE ON instrument_configs
                    FOR EACH ROW EXECUTE FUNCTION dtlps_lock_catalog_version();
                CREATE TRIGGER trg_notes_lock BEFORE INSERT OR UPDATE OR DELETE ON notes
                    FOR EACH ROW EXECUTE FUNCTION dtlps_lock_catalog_children('song_versions', 'song_version_id');
                CREATE TRIGGER trg_segments_lock BEFORE INSERT OR UPDATE OR DELETE ON segments
                    FOR EACH ROW EXECUTE FUNCTION dtlps_lock_catalog_children('song_versions', 'song_version_id');
                CREATE TRIGGER trg_string_mappings_lock BEFORE INSERT OR UPDATE OR DELETE ON string_mappings
                    FOR EACH ROW EXECUTE FUNCTION dtlps_lock_catalog_children('instrument_configs', 'instrument_config_id');
                CREATE TRIGGER trg_song_version_configs_publish BEFORE INSERT OR UPDATE ON song_version_configs
                    FOR EACH ROW EXECUTE FUNCTION dtlps_check_published_pair();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
            => throw new NotSupportedException("The old schema cannot preserve practice measures or catalog versions. Restore a backup for a rollback.");
    }
}
