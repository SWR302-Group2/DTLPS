using System.Text.Json;
using LuyenTranh.Repository.Configurations;
using LuyenTranh.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyenTranh.Repository;

public class LuyenTranhDbContext(DbContextOptions<LuyenTranhDbContext> options) : DbContext(options)
{
    public DbSet<PracticeSession> PracticeSessions => Set<PracticeSession>();
    public DbSet<PracticeMeasureResult> PracticeMeasureResults => Set<PracticeMeasureResult>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        CatalogConfiguration.Configure(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(LuyenTranhDbContext).Assembly);

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        foreach (var property in entity.GetProperties())
            property.SetColumnName(JsonNamingPolicy.SnakeCaseLower.ConvertName(property.Name));
    }
}
