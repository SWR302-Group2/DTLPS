using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyenTranh.Repository.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "practice_sessions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    SongVersion = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    InstrumentConfigVersion = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Segment = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    TempoPercent = table.Column<int>(type: "integer", nullable: false),
                    TargetNoteCount = table.Column<int>(type: "integer", nullable: false),
                    OnTimeNoteCount = table.Column<int>(type: "integer", nullable: false),
                    InPitchNoteCount = table.Column<int>(type: "integer", nullable: false),
                    MissedNoteCount = table.Column<int>(type: "integer", nullable: false),
                    UnclearPitchNoteCount = table.Column<int>(type: "integer", nullable: false),
                    ExtraNoteCount = table.Column<int>(type: "integer", nullable: false),
                    CompletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_practice_sessions", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_practice_sessions_UserId_CompletedAt",
                table: "practice_sessions",
                columns: new[] { "UserId", "CompletedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "practice_sessions");
        }
    }
}
