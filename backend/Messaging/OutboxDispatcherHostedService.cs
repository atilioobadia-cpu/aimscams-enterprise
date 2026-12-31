using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Messaging;

public sealed class OutboxService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<OutboxMessage> EnqueueAsync(
        Guid institutionId,
        string channel,
        string eventType,
        string recipient,
        string payloadJson,
        string idempotencyKey,
        int maxAttempts = 5,
        CancellationToken cancellationToken = default)
    {
        var existing = await db.OutboxMessages.AsNoTracking()
            .SingleOrDefaultAsync(m => m.IdempotencyKey == idempotencyKey, cancellationToken);
        if (existing is not null) return existing;

        var now = clock.GetUtcNow();
        var message = new OutboxMessage
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Channel = channel.Trim().ToUpperInvariant(),
            EventType = eventType.Trim(),
            Recipient = recipient.Trim(),
            PayloadJson = payloadJson,
            IdempotencyKey = idempotencyKey.Trim(),
            Status = OutboxMessageStatus.Pending,
            AttemptCount = 0,
            MaxAttempts = Math.Max(1, maxAttempts),
            NextAttemptAt = now,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.OutboxMessages.Add(message);
        await db.SaveChangesAsync(cancellationToken);
        return message;
    }

    public async Task<int> DispatchPendingAsync(
        Func<OutboxMessage, CancellationToken, Task> handler,
        int batchSize = 25,
        CancellationToken cancellationToken = default)
    {
        var now = clock.GetUtcNow();
        var due = await db.OutboxMessages
            .Where(m => m.Status == OutboxMessageStatus.Pending && m.NextAttemptAt <= now)
            .OrderBy(m => m.NextAttemptAt)
            .Take(Math.Clamp(batchSize, 1, 200))
            .ToListAsync(cancellationToken);

        var processedCount = 0;
        foreach (var message in due)
        {
            message.Status = OutboxMessageStatus.Processing;
            message.AttemptCount++;
            message.UpdatedAt = now;
            await db.SaveChangesAsync(cancellationToken);

            try
            {
                await handler(message, cancellationToken);
                message.Status = OutboxMessageStatus.Processed;
                message.ProcessedAt = clock.GetUtcNow();
                message.LastError = null;
                processedCount++;
            }
            catch (Exception ex)
            {
                message.LastError = ex.Message.Length > 1024 ? ex.Message[..1024] : ex.Message;
                if (message.AttemptCount >= message.MaxAttempts)
                {
                    message.Status = OutboxMessageStatus.DeadLetter;
                }
                else
                {
                    var delaySeconds = Math.Min(3600, (int)Math.Pow(2, message.AttemptCount) * 15);
                    message.Status = OutboxMessageStatus.Pending;
                    message.NextAttemptAt = clock.GetUtcNow().AddSeconds(delaySeconds);
                }
            }

            message.UpdatedAt = clock.GetUtcNow();
            await db.SaveChangesAsync(cancellationToken);
        }

        return processedCount;
    }

    public async Task<IReadOnlyList<OutboxMessage>> ListAsync(
        Guid institutionId, string? status, int limit, CancellationToken cancellationToken)
    {
        var query = db.OutboxMessages.AsNoTracking().Where(m => m.InstitutionId == institutionId);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(m => m.Status == status.Trim().ToUpperInvariant());
        return await query.OrderByDescending(m => m.CreatedAt).Take(Math.Clamp(limit, 1, 200)).ToListAsync(cancellationToken);
    }

    public async Task<(OutboxMessage? Message, string? Error, int StatusCode)> RetryAsync(
        Guid institutionId, Guid messageId, CancellationToken cancellationToken)
    {
        var message = await db.OutboxMessages.SingleOrDefaultAsync(
            m => m.Id == messageId && m.InstitutionId == institutionId, cancellationToken);
        if (message is null) return (null, "Outbox message not found.", 404);
        if (message.Status == OutboxMessageStatus.Processed)
            return (null, "Processed outbox messages cannot be retried.", 409);

        var now = clock.GetUtcNow();
        message.Status = OutboxMessageStatus.Pending;
        message.AttemptCount = 0;
        message.NextAttemptAt = now;
        message.LastError = null;
        message.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        return (message, null, 200);
    }
}

public sealed class OutboxDispatcherHostedService(
    IServiceScopeFactory scopes,
    IConfiguration configuration,
    ILogger<OutboxDispatcherHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!configuration.GetValue("Outbox:Enabled", false))
        {
            logger.LogInformation("Outbox dispatcher is disabled by configuration.");
            return;
        }

        var pollSeconds = Math.Max(5, configuration.GetValue("Outbox:PollSeconds", 15));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var outbox = scope.ServiceProvider.GetRequiredService<OutboxService>();
                var emailSender = scope.ServiceProvider.GetRequiredService<IEmailSender>();

                await outbox.DispatchPendingAsync(async (message, ct) =>
                {
                    if (message.Channel == "EMAIL")
                    {
                        await emailSender.SendAsync(message.Recipient, message.EventType, message.PayloadJson, ct);
                    }
                    else
                    {
                        logger.LogInformation(
                            "Outbox event {EventType} ({Channel}) delivered to {Recipient}.",
                            message.EventType, message.Channel, message.Recipient);
                    }
                }, batchSize: 25, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error dispatching outbox messages.");
            }

            await Task.Delay(TimeSpan.FromSeconds(pollSeconds), stoppingToken);
        }
    }
}
