using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class EmailChallengeTests
{
    private static readonly byte[] Key = new byte[32];
    private static readonly DateTimeOffset Now = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Correct_code_is_accepted_only_once()
    {
        var (challenge, code) = EmailChallenge.Create(Guid.NewGuid(), "sign-in", Key, Now);

        Assert.True(challenge.TryConsume(code, Key, Now));
        Assert.False(challenge.TryConsume(code, Key, Now));
    }

    [Fact]
    public void Expired_code_is_rejected()
    {
        var (challenge, code) = EmailChallenge.Create(Guid.NewGuid(), "sign-in", Key, Now);

        Assert.False(challenge.TryConsume(code, Key, Now.AddMinutes(10)));
    }

    [Fact]
    public void Five_incorrect_attempts_invalidate_the_challenge()
    {
        var (challenge, code) = EmailChallenge.Create(Guid.NewGuid(), "sign-in", Key, Now);
        var incorrect = code == "000000" ? "000001" : "000000";

        for (var i = 0; i < 5; i++)
            Assert.False(challenge.TryConsume(incorrect, Key, Now));

        Assert.False(challenge.TryConsume(code, Key, Now));
    }

    [Fact]
    public void Wrong_key_cannot_verify_code()
    {
        var (challenge, code) = EmailChallenge.Create(Guid.NewGuid(), "sign-in", Key, Now);
        var wrongKey = Enumerable.Repeat((byte)1, 32).ToArray();

        Assert.False(challenge.TryConsume(code, wrongKey, Now));
    }

    [Fact]
    public void Short_key_is_rejected()
    {
        Assert.Throws<ArgumentException>(() =>
            EmailChallenge.Create(Guid.NewGuid(), "sign-in", new byte[31], Now));
    }
}
