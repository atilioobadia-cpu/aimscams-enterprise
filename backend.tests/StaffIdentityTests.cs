using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class StaffIdentityTests
{
    [Fact]
    public void Password_hasher_does_not_store_plaintext_and_verifies_password()
    {
        var user = new StaffUser { UserName = "synthetic@example.invalid" };
        var hasher = new PasswordHasher<StaffUser>();
        var hash = hasher.HashPassword(user, "Synthetic test password 123!");

        Assert.DoesNotContain("Synthetic test password 123!", hash);
        Assert.NotEqual(PasswordVerificationResult.Failed,
            hasher.VerifyHashedPassword(user, hash, "Synthetic test password 123!"));
        Assert.Equal(PasswordVerificationResult.Failed,
            hasher.VerifyHashedPassword(user, hash, "wrong password"));
    }

    [Fact]
    public void Model_requires_unique_normalized_usernames()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=unused;Username=unused;Password=unused")
            .Options;
        using var db = new EnterpriseDbContext(options);
        var user = db.Model.FindEntityType(typeof(StaffUser))!;

        Assert.Contains(user.GetIndexes(), index =>
            index.IsUnique && index.Properties.Select(property => property.Name)
                .SequenceEqual([nameof(StaffUser.NormalizedUserName)]));
    }
}
