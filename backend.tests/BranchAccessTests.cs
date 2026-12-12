using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class BranchAccessTests
{
    private static readonly Guid Institution = Guid.Parse("10000000-0000-0000-0000-000000000001");
    private static readonly Guid OtherInstitution = Guid.Parse("10000000-0000-0000-0000-000000000002");
    private static readonly Guid BranchA = Guid.Parse("20000000-0000-0000-0000-000000000001");
    private static readonly Guid BranchB = Guid.Parse("20000000-0000-0000-0000-000000000002");

    [Fact]
    public void Denies_access_without_a_matching_grant()
    {
        Assert.False(BranchAccess.IsAllowed([], Institution, BranchA, "client.view"));
    }

    [Fact]
    public void Branch_grant_does_not_authorize_another_branch_or_action()
    {
        AccessGrant[] grants = [new(Institution, BranchA, "client.view", false)];
        Assert.True(BranchAccess.IsAllowed(grants, Institution, BranchA, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, Institution, BranchB, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, Institution, BranchA, "client.edit"));
    }

    [Fact]
    public void Institution_wide_grant_does_not_authorize_another_institution()
    {
        AccessGrant[] grants = [new(Institution, null, "client.view", true)];
        Assert.True(BranchAccess.IsAllowed(grants, Institution, BranchB, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, OtherInstitution, BranchB, "client.view"));
    }

    [Fact]
    public void Separate_grants_cannot_combine_permissions_and_scope()
    {
        AccessGrant[] grants =
        [
            new(Institution, BranchA, "client.view", false),
            new(Institution, BranchB, "client.edit", false)
        ];
        Assert.False(BranchAccess.IsAllowed(grants, Institution, BranchB, "client.view"));
    }

    [Fact]
    public void Missing_identifiers_and_ambiguous_scope_fail_closed()
    {
        AccessGrant[] grants = [new(Institution, null, "client.view", false)];
        Assert.False(BranchAccess.IsAllowed(grants, Institution, BranchA, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, Institution, Guid.Empty, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, Guid.Empty, BranchA, "client.view"));
        Assert.False(BranchAccess.IsAllowed(grants, Institution, BranchA, ""));
    }
}
