using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniInbox.Api.Data;
using MiniInbox.Api.Hubs;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Web JSON defaults accept "42" for a number (AllowReadingFromString), and OpenAPI then documents
// every int as `number | string`. Strict gives honest `number` types in the generated TS client.
builder.Services.AddControllersWithViews()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        o.JsonSerializerOptions.NumberHandling = JsonNumberHandling.Strict;
    });

// The OpenAPI generator reads these "HTTP" JSON options, MVC reads the ones above; keep both in sync
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});

builder.Services.Configure<DemoUsersOptions>(builder.Configuration.GetSection(DemoUsersOptions.Section));

// ---------- Database: EF Core + SQLite ----------
// A relative "Data Source" would resolve against the CURRENT directory, which differs between
// `dotnet run`, `dotnet run --project ..` (Playwright) and tests. Pin it to the project folder.
var sqlite = new SqliteConnectionStringBuilder(builder.Configuration.GetConnectionString("App"));
if (!Path.IsPathRooted(sqlite.DataSource) && sqlite.DataSource != ":memory:")
{
    sqlite.DataSource = Path.Combine(builder.Environment.ContentRootPath, sqlite.DataSource);
    Directory.CreateDirectory(Path.GetDirectoryName(sqlite.DataSource)!);
}

// AddDbContext registers AppDbContext as SCOPED: one instance per HTTP request (or per hub call).
// `sp` is the app's provider for the current scope, so the seeder can resolve options and the hasher.
builder.Services.AddDbContext<AppDbContext>((sp, o) => o
    .UseSqlite(sqlite.ConnectionString)
    .UseAsyncSeeding((db, _, ct) => Seed.RunAsync(db, sp, ct)));

// PBKDF2 with a per-user salt; stateless, so one shared instance is fine (singleton)
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "MiniInbox.Session";   // renamed: old cookies carried the email as the user id
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;

        // There is no server-rendered login page any more: the SPA owns /login.
        // .NET 10 already answers 401 for [ApiController] endpoints, but the SignalR negotiate
        // endpoint is not one of those, so without this it would get a 302 to /Account/Login,
        // which the SPA fallback would then answer with index.html (200). Always 401/403.
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
    });
builder.Services.AddAuthorization();

builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IMessageService, InMemoryMessageService>();   // the old SMS inbox (replaced in step 4)

builder.Services.AddScoped<IChatService, ChatService>();

builder.Services.AddSingleton<ConnectionRegistry>();
builder.Services.AddSingleton<IChatNotifier, ChatNotifier>();

// Unhandled exceptions become RFC 7807 JSON (what UseExceptionHandler() writes in production)
builder.Services.AddProblemDetails();

builder.Services.AddOpenApi(o => o.AddDocumentTransformer<HubContractsTransformer>());

builder.Services.AddSignalR()
    .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

// Apply pending migrations (and seed) at startup. Fine for a demo and for SQLite;
// in production you'd run a migration bundle or SQL script in the deploy pipeline instead.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

// ---------- Middleware pipeline

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi("/api-docs/{documentName}.json"); // GET /api-docs/v1.json
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/api-docs/v1.json", "Mini Inbox v1"));  // /swagger
}
else
{
    app.UseExceptionHandler();
    app.UseHsts();
    app.UseHttpsRedirection();
}

// Production only in practice: in development wwwroot is empty and Vite serves the SPA.
// Vite fingerprints everything under /assets, so those can be cached forever.
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        if (ctx.Context.Request.Path.StartsWithSegments("/assets"))
            ctx.Context.Response.Headers["Cache-Control"] = "public, max-age=31536000, immutable";
    },
});

app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<InboxHub>("/hubs/inbox");
app.MapHub<ChatHub>("/hubs/chat", o => o.CloseOnAuthenticationExpiration = true);

// Unknown /api or /hubs URLs must be a real 404, not the SPA's index.html.
app.Map("/api/{**rest}", () => Results.NotFound());
app.Map("/hubs/{**rest}", () => Results.NotFound());

// Any other URL without a file extension (/, /login, /inbox) is a client-side route:
// return index.html and let Vue Router take over. Never cache it, so a deploy is picked up.
app.MapFallbackToFile("index.html", new StaticFileOptions
{
    OnPrepareResponse = ctx => ctx.Context.Response.Headers["Cache-Control"] = "no-cache",
});

app.Run();

public partial class Program;
