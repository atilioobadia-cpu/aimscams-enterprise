using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Messaging;

public sealed record SendMemberEmailRequest(Guid ClientId, string? Subject, string? Body);

public static class MessageEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/messages/status", (HttpContext context, IConfiguration configuration) =>
        {
            if (!TryUserId(context, out _)) return Results.Forbid();
            var keys = EmailRuntimeConfiguration.Inspect(configuration).Settings.Take(5).ToArray();
            var ready = keys.Length == 5 && keys.All(item => item.Valid);
            return Results.Ok(new
            {
                email = new { ready, provider = ready ? "SMTP" : null, status = ready ? "Ready" : "Configuration required" },
                sms = new { ready = false, provider = (string?)null, status = "No SMS gateway is configured" }
            });
        }).RequireAuthorization();

        app.MapGet("/api/messages/email-recipients", async (HttpContext context, EnterpriseDbContext db,
            UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
        {
            var scope = await ResolveScopeAsync(context, users, grants, "messages.view", cancellationToken);
            if (scope is null) return Results.Forbid();
            var query = db.Clients.AsNoTracking().Where(client => client.InstitutionId == scope.InstitutionId &&
                client.Status == "ACTIVE" && client.EmailVerified && client.Email != null && client.Email != "");
            if (!scope.InstitutionWide) query = query.Where(client => client.BranchId.HasValue && scope.BranchIds.Contains(client.BranchId.Value));
            var rows = await query.OrderBy(client => client.FullName)
                .Select(client => new { id = client.Id, name = client.FullName, email = client.Email, branchId = client.BranchId })
                .ToListAsync(cancellationToken);
            return Results.Ok(rows);
        }).RequireAuthorization();

        app.MapGet("/api/messages/logs", async (HttpContext context, EnterpriseDbContext db,
            UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
        {
            var scope = await ResolveScopeAsync(context, users, grants, "messages.view", cancellationToken);
            if (scope is null) return Results.Forbid();
            var events = await db.AuditEvents.AsNoTracking().Where(item => item.InstitutionId == scope.InstitutionId &&
                item.Action == "member-email-sent" && item.EntityType == "member-email")
                .OrderByDescending(item => item.OccurredAt).Take(500).ToListAsync(cancellationToken);
            var ids = events.Select(item => Guid.TryParse(item.EntityId, out var id) ? id : Guid.Empty)
                .Where(id => id != Guid.Empty).Distinct().ToArray();
            var clients = await db.Clients.AsNoTracking().Where(client => client.InstitutionId == scope.InstitutionId && ids.Contains(client.Id))
                .ToDictionaryAsync(client => client.Id, cancellationToken);
            var rows = events.Select(item =>
            {
                var id = Guid.TryParse(item.EntityId, out var parsed) ? parsed : Guid.Empty;
                clients.TryGetValue(id, out var client);
                if (!scope.InstitutionWide && (client?.BranchId is not { } branchId || !scope.BranchIds.Contains(branchId))) return null;
                return new
                {
                    id = item.Id,
                    date = item.OccurredAt,
                    recipient = client?.FullName ?? "Member unavailable",
                    email = client?.Email,
                    sendingStatus = item.Outcome == "success" ? "SMTP accepted" : "Failed",
                    messageType = "Email",
                    template = "—"
                };
            }).Where(item => item != null).ToArray();
            return Results.Ok(rows);
        }).RequireAuthorization();

        app.MapPost("/api/messages/email", async (HttpContext context, SendMemberEmailRequest request,
            EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, IEmailSender emailSender,
            IConfiguration configuration, TimeProvider clock, CancellationToken cancellationToken) =>
        {
            var scope = await ResolveScopeAsync(context, users, grants, "messages.edit", cancellationToken);
            if (scope is null) return Results.Forbid();
            if (request.ClientId == Guid.Empty || string.IsNullOrWhiteSpace(request.Subject) ||
                request.Subject.Trim().Length > 200 || request.Subject.Contains('\r') || request.Subject.Contains('\n') ||
                string.IsNullOrWhiteSpace(request.Body) || request.Body.Length > 10000)
                return Results.BadRequest(new { message = "Choose a recipient and provide a subject and message up to 10,000 characters." });
            var keys = EmailRuntimeConfiguration.Inspect(configuration).Settings.Take(5).ToArray();
            if (keys.Length != 5 || keys.Any(item => !item.Valid))
                return Results.Problem("Email sending is not configured.", statusCode: StatusCodes.Status503ServiceUnavailable);
            var query = db.Clients.Where(client => client.Id == request.ClientId && client.InstitutionId == scope.InstitutionId &&
                client.Status == "ACTIVE" && client.EmailVerified && client.Email != null && client.Email != "");
            if (!scope.InstitutionWide) query = query.Where(client => client.BranchId.HasValue && scope.BranchIds.Contains(client.BranchId.Value));
            var recipient = await query.SingleOrDefaultAsync(cancellationToken);
            if (recipient?.Email == null)
                return Results.NotFound(new { message = "An active member with a verified email was not found in your branch scope." });
            try
            {
                await emailSender.SendAsync(recipient.Email, request.Subject.Trim(), request.Body, cancellationToken);
                db.AuditEvents.Add(AuditEvent.Record(scope.InstitutionId, scope.UserId, "member-email-sent", "success",
                    "message-service", clock.GetUtcNow(), "member-email", recipient.Id.ToString(), context.TraceIdentifier));
                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(new { status = "smtp-accepted", message = "SMTP accepted the message. Mailbox delivery is not confirmed." });
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { throw; }
            catch (Exception error)
            {
                db.AuditEvents.Add(AuditEvent.Record(scope.InstitutionId, scope.UserId, "member-email-sent", "failed",
                    "message-service", clock.GetUtcNow(), "member-email", recipient.Id.ToString(),
                    EmailRuntimeConfiguration.FailureCategory(error)));
                await db.SaveChangesAsync(cancellationToken);
                return Results.Problem("Email was not accepted by SMTP. Check the message log and email configuration.",
                    statusCode: StatusCodes.Status502BadGateway);
            }
        }).RequireAuthorization();
    }

    private static bool TryUserId(HttpContext context, out Guid userId)
    {
        userId = Guid.Empty;
        return context.User.Identity is ClaimsIdentity { IsAuthenticated: true } identity &&
            Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out userId);
    }

    private static async Task<BranchScope?> ResolveScopeAsync(HttpContext context, UserManager<StaffUser> users,
        RoleGrantReader grants, string permission, CancellationToken cancellationToken)
    {
        if (!TryUserId(context, out var userId)) return null;
        var access = await grants.GetGrantsAsync(userId, permission, cancellationToken);
        var user = await users.FindByIdAsync(userId.ToString());
        if (user == null || user.InstitutionId == Guid.Empty || access.Count == 0 ||
            access.Any(item => item.InstitutionId != user.InstitutionId)) return null;
        return BranchScope.From(user.InstitutionId, user.Id, access);
    }
}
