using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class ProfileAvatarTests
{
    private static readonly byte[] ValidPngBytes =
    [
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
        0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
        0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
        0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
        0x42, 0x60, 0x82
    ];

    private static readonly byte[] ValidJpegBytes = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01];
    private static readonly byte[] ValidWebpBytes = [(byte)'R', (byte)'I', (byte)'F', (byte)'F', 0x24, 0x00, 0x00, 0x00, (byte)'W', (byte)'E', (byte)'B', (byte)'P', 0x56, 0x50, 0x38, 0x20];

    [Fact]
    public async Task Self_upload_valid_png_updates_me_serves_image_with_nosniff_and_audits()
    {
        await using var app = CreateTestApp();
        var inst = Guid.NewGuid();
        var user = await SeedUserAsync(app, inst, "alice@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, user.Id);
        var csrf = await GetCsrfAsync(client);

        using var form = BuildMultipart(ValidPngBytes, "photo.png", "image/png");
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form };
        req.Headers.Add("RequestVerificationToken", csrf);
        var uploadResp = await client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, uploadResp.StatusCode);
        var uploadJson = await uploadResp.Content.ReadFromJsonAsync<JsonElement>();
        var avatarUrl = uploadJson.GetProperty("avatarUrl").GetString();
        Assert.NotNull(avatarUrl);
        Assert.StartsWith("/api/auth/me/avatar?v=", avatarUrl, StringComparison.Ordinal);

        var meJson = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.Equal(avatarUrl, meJson.GetProperty("avatarUrl").GetString());

        var imgResp = await client.GetAsync(avatarUrl);
        Assert.Equal(HttpStatusCode.OK, imgResp.StatusCode);
        Assert.Equal("image/png", imgResp.Content.Headers.ContentType?.MediaType);
        Assert.True(imgResp.Headers.TryGetValues("X-Content-Type-Options", out var nosniff));
        Assert.Contains("nosniff", nosniff!, StringComparer.OrdinalIgnoreCase);

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Contains(await db.AuditEvents.ToListAsync(),
            e => e.TargetUserId == user.Id && e.Action == "profile-avatar-updated" && e.Outcome == "success");
    }

    [Fact]
    public async Task Self_upload_accepts_jpeg_and_webp_magic_bytes()
    {
        await using var app = CreateTestApp();
        var user = await SeedUserAsync(app, Guid.NewGuid(), "bob@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, user.Id);
        var csrf = await GetCsrfAsync(client);

        using (var form = BuildMultipart(ValidJpegBytes, "avatar.jpg", "image/jpeg"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var resp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        }
        var jpegResp = await client.GetAsync("/api/auth/me/avatar");
        Assert.Equal("image/jpeg", jpegResp.Content.Headers.ContentType?.MediaType);

        using (var form = BuildMultipart(ValidWebpBytes, "avatar.webp", "image/webp"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var resp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        }
        var webpResp = await client.GetAsync("/api/auth/me/avatar");
        Assert.Equal("image/webp", webpResp.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Upload_rejects_svg_and_html_disguised_as_png()
    {
        await using var app = CreateTestApp();
        var user = await SeedUserAsync(app, Guid.NewGuid(), "carol@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, user.Id);
        var csrf = await GetCsrfAsync(client);

        var svgBytes = Encoding.UTF8.GetBytes("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>");
        using (var form = BuildMultipart(svgBytes, "avatar.svg", "image/svg+xml"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var resp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        }

        var htmlBytes = Encoding.UTF8.GetBytes("<html><body>not a png</body></html>");
        using (var form = BuildMultipart(htmlBytes, "avatar.png", "image/png"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var resp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        }
    }

    [Fact]
    public async Task Upload_rejects_files_over_2mb()
    {
        await using var app = CreateTestApp();
        var user = await SeedUserAsync(app, Guid.NewGuid(), "dave@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, user.Id);
        var csrf = await GetCsrfAsync(client);

        var bigBytes = new byte[(2 * 1024 * 1024) + 128];
        Array.Copy(ValidPngBytes, bigBytes, ValidPngBytes.Length);
        using var form = BuildMultipart(bigBytes, "huge.png", "image/png");
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form };
        req.Headers.Add("RequestVerificationToken", csrf);
        var resp = await client.SendAsync(req);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, resp.StatusCode);
    }

    [Fact]
    public async Task Delete_own_avatar_clears_me_and_returns_404_on_get()
    {
        await using var app = CreateTestApp();
        var user = await SeedUserAsync(app, Guid.NewGuid(), "eve@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, user.Id);
        var csrf = await GetCsrfAsync(client);

        using (var form = BuildMultipart(ValidPngBytes, "photo.png", "image/png"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/me/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var uploadResp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, uploadResp.StatusCode);
        }

        using (var delReq = new HttpRequestMessage(HttpMethod.Delete, "/api/auth/me/avatar"))
        {
            delReq.Headers.Add("RequestVerificationToken", csrf);
            var delResp = await client.SendAsync(delReq);
            Assert.Equal(HttpStatusCode.NoContent, delResp.StatusCode);
        }

        var getResp = await client.GetAsync("/api/auth/me/avatar");
        Assert.Equal(HttpStatusCode.NotFound, getResp.StatusCode);
        var meJson = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.Equal(JsonValueKind.Null, meJson.GetProperty("avatarUrl").ValueKind);
    }

    [Fact]
    public async Task Cross_institution_admin_cannot_access_upload_or_delete_foreign_user_avatar()
    {
        await using var app = CreateTestApp();
        var instA = Guid.NewGuid();
        var instB = Guid.NewGuid();
        var adminA = await SeedUserAsync(app, instA, "admin@insta.co.tz", withUserAdminRole: true);
        var userB = await SeedUserAsync(app, instB, "staff@instb.co.tz");

        // Seed avatar directly for userB.
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.StaffUserAvatars.Add(new StaffUserAvatar
            {
                UserId = userB.Id,
                InstitutionId = instB,
                ContentType = "image/png",
                ImageBytes = ValidPngBytes,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        await SignInAsAsync(client, adminA.Id);
        var csrf = await GetCsrfAsync(client);

        var getResp = await client.GetAsync($"/api/settings/users/{userB.Id}/avatar");
        Assert.Equal(HttpStatusCode.NotFound, getResp.StatusCode);

        using (var form = BuildMultipart(ValidPngBytes, "x.png", "image/png"))
        using (var req = new HttpRequestMessage(HttpMethod.Post, $"/api/settings/users/{userB.Id}/avatar") { Content = form })
        {
            req.Headers.Add("RequestVerificationToken", csrf);
            var postResp = await client.SendAsync(req);
            Assert.Equal(HttpStatusCode.NotFound, postResp.StatusCode);
        }

        using (var delReq = new HttpRequestMessage(HttpMethod.Delete, $"/api/settings/users/{userB.Id}/avatar"))
        {
            delReq.Headers.Add("RequestVerificationToken", csrf);
            var delResp = await client.SendAsync(delReq);
            Assert.Equal(HttpStatusCode.NotFound, delResp.StatusCode);
        }
    }

    private static MultipartFormDataContent BuildMultipart(byte[] bytes, string fileName, string contentType)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        form.Add(content, "file", fileName);
        return form;
    }

    private static async Task<StaffUser> SeedUserAsync(
        WebApplicationFactory<Program> app, Guid institutionId, string email, bool withUserAdminRole = false)
    {
        using var scope = app.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            LockoutEnabled = true,
            FullName = "Avatar Test User"
        };
        var res = await users.CreateAsync(user, "Strong-P@ssw0rd!2027");
        Assert.True(res.Succeeded);

        if (withUserAdminRole)
        {
            var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var role = new IdentityRole<Guid>("Admin") { NormalizedName = "ADMIN" };
            await roles.CreateAsync(role);
            await users.AddToRoleAsync(user, "Admin");
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                RoleId = role.Id,
                Permission = "settings.user.view",
                InstitutionWide = true
            });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                RoleId = role.Id,
                Permission = "settings.user.edit",
                InstitutionWide = true
            });
            await db.SaveChangesAsync();
        }
        return user;
    }

    private static async Task SignInAsAsync(HttpClient client, Guid userId)
    {
        var resp = await client.PostAsync($"/test-avatar/sign-in?userId={userId}", content: null);
        Assert.Equal(HttpStatusCode.NoContent, resp.StatusCode);
    }

    private static async Task<string> GetCsrfAsync(HttpClient client)
    {
        var resp = await client.GetFromJsonAsync<JsonElement>("/api/antiforgery/token");
        return resp.GetProperty("token").GetString()!;
    }

    private static WebApplicationFactory<Program> CreateTestApp()
    {
        var dbName = $"avatar-{Guid.NewGuid():N}";
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(dbName));
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
                services.AddTransient<IStartupFilter, AvatarSignInFilter>();
                services.Configure<CookieAuthenticationOptions>(
                    CookieAuthenticationDefaults.AuthenticationScheme,
                    options => options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest);
            });
        });
    }

    private sealed class AvatarSignInFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (context.Request.Path == "/test-avatar/sign-in" &&
                    Guid.TryParse(context.Request.Query["userId"], out var userId))
                {
                    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
                    var session = StaffSession.Create(userId, DateTimeOffset.UtcNow);
                    db.StaffSessions.Add(session);
                    await db.SaveChangesAsync();

                    var claims = new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                        new Claim(ClaimTypes.Name, "Avatar Test User"),
                        new Claim("sid", session.Id.ToString()),
                        new Claim("amr", "mfa")
                    };
                    var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
                    await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
                    context.Response.StatusCode = StatusCodes.Status204NoContent;
                    return;
                }
                await nextMiddleware();
            });
            next(app);
        };
    }
}
