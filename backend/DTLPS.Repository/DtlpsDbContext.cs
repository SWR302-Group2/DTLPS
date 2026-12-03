using DTLPS.Repository.Entities;
using Microsoft.EntityFrameworkCore;

namespace DTLPS.Repository;

public class DtlpsDbContext(DbContextOptions<DtlpsDbContext> options) : DbContext(options)
{
    public DbSet<PracticeSession> PracticeSessions => Set<PracticeSession>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
        => modelBuilder.ApplyConfigurationsFromAssembly(typeof(DtlpsDbContext).Assembly);
}
