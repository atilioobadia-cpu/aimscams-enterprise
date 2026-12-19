using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class TransactionChannelTests
{
    [Fact]
    public void Resolver_rejects_unknown_channel()
    {
        Assert.Equal("", TransactionChannelResolver.Validate("NotAChannel"));
        Assert.Equal("", TransactionChannelResolver.Validate(null));
    }

    [Fact]
    public void Resolver_accepts_canonical_channel()
    {
        Assert.Equal("Teller", TransactionChannelResolver.Validate("teller"));
        Assert.Equal("Bank", TransactionChannelResolver.Validate("Bank"));
    }

    [Fact]
    public void ResolveFromWorkflow_maps_known_workflows()
    {
        Assert.Equal("Automated", TransactionChannelResolver.ResolveFromWorkflow("interest-accrual"));
        Assert.Equal("Standing Order", TransactionChannelResolver.ResolveFromWorkflow("standing-instruction"));
        Assert.Equal("Bulk Import", TransactionChannelResolver.ResolveFromWorkflow("bulk-import"));
        Assert.Equal("", TransactionChannelResolver.ResolveFromWorkflow("unknown-workflow"));
    }

    [Fact]
    public void ResolveTeller_requires_till_session()
    {
        Assert.Equal("Teller", TransactionChannelResolver.ResolveTeller(true, true));
        Assert.Equal("", TransactionChannelResolver.ResolveTeller(true, false));
        Assert.Equal("", TransactionChannelResolver.ResolveTeller(false, true));
    }

    [Fact]
    public void ResolveFromAccount_uses_configured_channel()
    {
        Assert.Equal("Mobile Money", TransactionChannelResolver.ResolveFromAccount("Mobile Money", "Bank"));
        Assert.Equal("Cash Office", TransactionChannelResolver.ResolveFromAccount("", "Cash"));
        Assert.Equal("Bank", TransactionChannelResolver.ResolveFromAccount("", "Bank"));
        Assert.Equal("", TransactionChannelResolver.ResolveFromAccount("", "Unknown"));
    }
}