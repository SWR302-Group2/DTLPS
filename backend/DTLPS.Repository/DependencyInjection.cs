using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DTLPS.Repository;

public static class DependencyInjection
{
    public static IServiceCollection AddRepository(this IServiceCollection services, string? connectionString)
        => services.AddDbContext<DtlpsDbContext>(options => options.UseNpgsql(connectionString));
}
