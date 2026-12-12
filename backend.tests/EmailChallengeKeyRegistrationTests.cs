using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Tests;

public class EmailChallengeKeyRegistrationTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("not-base64")]
    [InlineData("AQID")]
    [InlineData("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")]
    public void Missing_or_invalid_configuration_fails_closed(string? configuredKey)
    {
        using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.UseSetting("EmailChallenge:VerifierKey", configuredKey));

        Assert.Throws<InvalidOperationException>(() => app.Services.GetRequiredService<EmailChallengeKey>());
    }

    [Fact]
    public void Configured_key_is_used_by_the_application()
    {
        var key = Enumerable.Range(1, 32).Select(value => (byte)value).ToArray();
        using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.UseSetting("EmailChallenge:VerifierKey", Convert.ToBase64String(key)));

        Assert.Equal(key, app.Services.GetRequiredService<EmailChallengeKey>().Value);
    }
}
