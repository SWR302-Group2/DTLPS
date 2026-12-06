using System.Text.Json;
using DTLPS.Repository.Configurations;
using DTLPS.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace DTLPS.Repository;

public class DtlpsDbContext(DbContextOptions<DtlpsDbContext> options) : DbContext(options)
{
    public DbSet<PracticeSession> PracticeSessions => Set<PracticeSession>();
    public DbSet<PracticeMeasureResult> PracticeMeasureResults => Set<PracticeMeasureResult>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        CatalogConfiguration.Configure(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(DtlpsDbContext).Assembly);

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        foreach (var property in entity.GetProperties())
            property.SetColumnName(JsonNamingPolicy.SnakeCaseLower.ConvertName(property.Name));
    }
}
