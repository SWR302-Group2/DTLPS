using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace DTLPS.Repository;

/// <summary>Chỉ dùng cho công cụ <c>dotnet ef</c> (tạo migration); không dùng khi chạy ứng dụng.</summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<DtlpsDbContext>
{
    public DtlpsDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Default")
            ?? "Host=localhost;Port=5433;Database=dtlps;Username=dtlps;Password=dtlps_dev";
        var options = new DbContextOptionsBuilder<DtlpsDbContext>().UseNpgsql(connectionString).Options;
        return new DtlpsDbContext(options);
    }
}
