using Aimscams.Enterprise.Api.Auditing;

namespace Aimscams.Enterprise.Api.Tests;

public class AuditEventTests
{
    [Fact]
    public void Bootstrap_event_captures_actor_target_and_institution()
    {
        var institution = Guid.NewGuid();
        var target = Guid.NewGuid();
        var now = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

        var entry = AuditEvent.FirstAdministratorProvisioned(institution, target, "synthetic_operator", now);

        Assert.Equal(institution, entry.InstitutionId);
        Assert.Equal(target, entry.TargetUserId);
        Assert.Equal("synthetic_operator", entry.DatabaseOperator);
        Assert.Equal("first-administrator-provisioned", entry.Action);
        Assert.Equal("success", entry.Outcome);
        Assert.Equal(now, entry.OccurredAt);
    }

    [Fact]
    public void Bootstrap_event_rejects_missing_actor_or_target()
    {
        Assert.Throws<ArgumentException>(() =>
            AuditEvent.FirstAdministratorProvisioned(Guid.NewGuid(), Guid.Empty, "operator", DateTimeOffset.UtcNow));
        Assert.Throws<ArgumentException>(() =>
            AuditEvent.FirstAdministratorProvisioned(Guid.NewGuid(), Guid.NewGuid(), "", DateTimeOffset.UtcNow));
    }
}
