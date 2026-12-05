using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace MiniInbox.Api.Data;

// One DbContext per HTTP request (scoped). It is a unit of work + change tracker, NOT thread-safe.
public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Conversation> Conversations => Set<Conversation>();
    public DbSet<ConversationMember> ConversationMembers => Set<ConversationMember>();
    public DbSet<Message> Messages => Set<Message>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(u => u.Email).HasMaxLength(256).UseCollation("NOCASE");  // case-insensitive login
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.DisplayName).HasMaxLength(100);
        });

        b.Entity<Conversation>(e =>
        {
            e.Property(c => c.Name).HasMaxLength(100);
        });

        b.Entity<ConversationMember>(e =>
        {
            e.HasKey(m => new { m.ConversationId, m.UserId });     // composite PK: a user joins a room once
            e.HasIndex(m => m.UserId);                              // "my conversations"
        });

        b.Entity<Message>(e =>
        {
            e.Property(m => m.Body).HasMaxLength(2000);
            e.HasIndex(m => new { m.ConversationId, m.Id });        // history and "after id N" per room
            e.HasIndex(m => new { m.SenderId, m.ClientMessageId }).IsUnique();   // idempotent send
        });
    }

    // SQLite can't ORDER BY or compare DateTimeOffset natively; store it as a sortable long (ticks UTC).
    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        c.Properties<DateTimeOffset>().HaveConversion<DateTimeOffsetToBinaryConverter>();
    }
}
