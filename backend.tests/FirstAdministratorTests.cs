using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class FirstAdministratorTests
{
    [Fact]
    public async Task Rejects_missing_institution_before_accessing_the_database()
    {
        var provisioner = new FirstAdministrator(null!, null!, null!);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            provisioner.CreateAsync(Guid.Empty, "synthetic@example.invalid", "synthetic password"));
    }

    [Fact]
    public async Task Rejects_empty_password_before_accessing_the_database()
    {
        var provisioner = new FirstAdministrator(null!, null!, null!);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            provisioner.CreateAsync(Guid.NewGuid(), "synthetic@example.invalid", ""));
    }

    [Fact]
    public async Task Rejects_invalid_email_before_accessing_the_database()
    {
        var provisioner = new FirstAdministrator(null!, null!, null!);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            provisioner.CreateAsync(Guid.NewGuid(), "not-an-email", "synthetic password"));
    }
}
