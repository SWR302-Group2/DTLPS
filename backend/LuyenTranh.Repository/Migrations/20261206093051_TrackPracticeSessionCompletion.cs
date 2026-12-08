using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LuyenTranh.Repository.Migrations
{
    /// <inheritdoc />
    public partial class TrackPracticeSessionCompletion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "StartedAt",
                table: "practice_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.Sql("""UPDATE practice_sessions SET "StartedAt" = "CompletedAt";""");

            migrationBuilder.AlterColumn<DateTimeOffset>(
                name: "StartedAt",
                table: "practice_sessions",
                type: "timestamp with time zone",
                nullable: false,
                oldClrType: typeof(DateTimeOffset),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.AlterColumn<DateTimeOffset>(
                name: "CompletedAt",
                table: "practice_sessions",
                type: "timestamp with time zone",
                nullable: true,
                oldClrType: typeof(DateTimeOffset),
                oldType: "timestamp with time zone");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Để PostgreSQL từ chối rollback nếu còn lượt đang chờ đồng bộ.
            migrationBuilder.AlterColumn<DateTimeOffset>(
                name: "CompletedAt",
                table: "practice_sessions",
                type: "timestamp with time zone",
                nullable: false,
                oldClrType: typeof(DateTimeOffset),
                oldType: "timestamp with time zone",
                oldNullable: true);

            migrationBuilder.DropColumn(
                name: "StartedAt",
                table: "practice_sessions");
        }
    }
}
