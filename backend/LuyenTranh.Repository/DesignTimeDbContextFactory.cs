using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace LuyenTranh.Repository;

/// <summary>Chỉ dùng cho công cụ <c>dotnet ef</c> (tạo migration); không dùng khi chạy ứng dụng.</summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<LuyenTranhDbContext>
{
    public LuyenTranhDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Default")
            ?? "Host=localhost;Port=5433;Database=luyen_tranh;Username=luyen_tranh;Password=luyen_tranh_dev";
        var options = new DbContextOptionsBuilder<LuyenTranhDbContext>().UseNpgsql(connectionString).Options;
        return new LuyenTranhDbContext(options);
    }
}
