using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.Cookies;
using MiniInbox.Api.Hubs;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.Configure<DemoUserOptions>(builder.Configuration.GetSection(DemoUserOptions.Section));

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "MiniInbox.Auth";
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
builder.Services.AddSingleton<IMessageService, InMemoryMessageService>();

// Unhandled exceptions become RFC 7807 JSON (what UseExceptionHandler() writes in production)
builder.Services.AddProblemDetails();

builder.Services.AddOpenApi();

builder.Services.AddSignalR()
    .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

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
