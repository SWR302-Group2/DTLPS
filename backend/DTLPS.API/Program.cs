using DTLPS.Repository;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddRepository(builder.Configuration.GetConnectionString("Default"));

var app = builder.Build();
app.MapControllers();
app.MapHealthChecks("/health");
app.Run();

public partial class Program
{
}
