using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace MiniInbox.Api.Data;

public sealed class DemoUsersOptions
{
    public const string Section = "DemoUsers";

    // Shared password for every demo user. Lives in user secrets, never in appsettings:
    //   dotnet user-secrets set DemoUsers:Password <password>
    public string Password { get; set; } = "";
    public List<DemoUser> Users { get; set; } = [];

    public sealed class DemoUser
    {
        public string Email { get; set; } = "";
        public string DisplayName { get; set; } = "";
    }
}

public static class Seed
{
    // Runs inside Database.MigrateAsync() (EF Core 9+ UseAsyncSeeding), so it always sees the latest schema.
    // Idempotent: only fills an empty database. Delete App_Data/miniinbox.db to start over.
    public static async Task RunAsync(DbContext context, IServiceProvider services, CancellationToken ct)
    {
        var db = (AppDbContext)context;
        if (await db.Users.AnyAsync(ct)) return;

        var options = services.GetRequiredService<IOptions<DemoUsersOptions>>().Value;
        if (options.Users.Count == 0) return;   // production: no demo data
        if (string.IsNullOrEmpty(options.Password))
            throw new InvalidOperationException(
                "Set the demo password first: dotnet user-secrets set DemoUsers:Password <password>");

        var hasher = services.GetRequiredService<IPasswordHasher<User>>();
        var now = services.GetRequiredService<TimeProvider>().GetUtcNow();

        var users = options.Users.Select(u => new User { Email = u.Email, DisplayName = u.DisplayName }).ToList();
        foreach (var u in users) u.PasswordHash = hasher.HashPassword(u, options.Password);

        var general = new Conversation
        {
            Name = "General",
            CreatedAt = now,
            Members = users.Select(u => new ConversationMember { User = u, JoinedAt = now }).ToList(),
        };
        general.Messages.Add(new Message
        {
            Sender = users[0], Body = "Welcome to the General room!", SentAt = now, ClientMessageId = Guid.NewGuid(),
        });

        db.Conversations.Add(general);   // adds the users and members too: EF follows the object graph
        await db.SaveChangesAsync(ct);
    }
}
