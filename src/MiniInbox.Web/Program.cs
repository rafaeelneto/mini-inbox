using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.Cookies;
using MiniInbox.Web.Hubs;
using MiniInbox.Web.Infrastructure;
using MiniInbox.Web.Services;
using Vite.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
// The OpenAPI generator reads these "HTTP" JSON options, MVC reads the ones above; keep both in sync
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.Configure<DemoUserOptions>(builder.Configuration.GetSection(DemoUserOptions.Section));

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.LoginPath = "/Account/Login";
        o.LogoutPath = "/Account/Logout";
        o.Cookie.Name = "MiniInbox.Auth";
        o.Cookie.HttpOnly = true;                       // JavaScript can't read it, so XSS can't steal it
        o.Cookie.SameSite = SameSiteMode.Lax;           // not sent on cross-site POSTs or sub-requests
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest          // our http profile and Playwright
            : CookieSecurePolicy.Always;                // HTTPS only in production
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;
    });

builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IMessageService, InMemoryMessageService>();

builder.Services.AddOpenApi();

builder.Services.AddSignalR()
    .AddJsonProtocol(o => o.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddViteServices();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi("/api-docs/{documentName}.json"); // GET /api-docs/v1.json
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/api-docs/v1.json", "Mini Inbox v1"));  // /swagger
    app.UseWebSockets();
    app.UseViteDevelopmentServer(true);
}

app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapStaticAssets();

app.MapHub<InboxHub>("/hubs/inbox");

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.Run();
