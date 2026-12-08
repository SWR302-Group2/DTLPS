namespace LuyenTranh.Repository.Entities;

internal sealed class User
{
    public Guid Id { get; set; }
    public string Role { get; set; } = "learner";
}
