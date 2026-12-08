using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace LuyenTranh.Repository.Migrations;

[DbContext(typeof(LuyenTranhDbContext))]
[Migration("20261209090000_RenameCatalogFunctions")]
public sealed class RenameCatalogFunctions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        ALTER FUNCTION dtlps_lock_catalog_version() RENAME TO luyen_tranh_lock_catalog_version;
        ALTER FUNCTION dtlps_lock_catalog_children() RENAME TO luyen_tranh_lock_catalog_children;
        ALTER FUNCTION dtlps_check_published_pair() RENAME TO luyen_tranh_check_published_pair;
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        ALTER FUNCTION luyen_tranh_lock_catalog_version() RENAME TO dtlps_lock_catalog_version;
        ALTER FUNCTION luyen_tranh_lock_catalog_children() RENAME TO dtlps_lock_catalog_children;
        ALTER FUNCTION luyen_tranh_check_published_pair() RENAME TO dtlps_check_published_pair;
        """);
}
