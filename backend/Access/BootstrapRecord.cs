namespace Aimscams.Enterprise.Api.Access;

public sealed class BootstrapRecord
{
    public int Id { get; set; }
    public Guid AdministratorId { get; set; }
    public string DatabaseOperator { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
}
