using System.Text.Json.Serialization;
using MiniInbox.Web.Hubs;
using MiniInbox.Web.Services;
using Vite.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
// The OpenAPI generator reads these "HTTP" JSON options, MVC reads the ones above; keep both in sync
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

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

app.UseAuthorization();

app.MapStaticAssets();

app.MapHub<InboxHub>("/hubs/inbox");

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.Run();
