using System.Linq.Expressions;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using MiniInbox.Api.Data;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Services;

public enum ChatError { None, NotFound, NotMember }

// A tiny result type instead of exceptions for expected outcomes ("not a member" is not exceptional).
public readonly record struct ChatResult<T>(T? Value, ChatError Error)
{
    public static implicit operator ChatResult<T>(T value) => new(value, ChatError.None);
    public static implicit operator ChatResult<T>(ChatError error) => new(default, error);
}

public interface IChatService
{
    Task<IReadOnlyList<ConversationDto>> ListConversationsAsync(int userId, CancellationToken ct = default);
    Task<ConversationDto?> GetConversationAsync(int userId, int conversationId, CancellationToken ct = default);
    Task<ConversationDto> CreateConversationAsync(int userId, string name, CancellationToken ct = default);
    Task<ConversationDto?> JoinAsync(int userId, int conversationId, CancellationToken ct = default);
    Task<bool> LeaveAsync(int userId, int conversationId, CancellationToken ct = default);
    Task<bool> IsMemberAsync(int userId, int conversationId, CancellationToken ct = default);

    /// <summary>afterId = null: the latest <paramref name="limit"/> messages. Otherwise: messages with Id &gt; afterId (catch-up).</summary>
    Task<ChatResult<IReadOnlyList<ChatMessageDto>>> GetMessagesAsync(
        int userId, int conversationId, long? afterId, int limit, CancellationToken ct = default);

    Task<ChatResult<(ChatMessageDto Message, bool Created)>> SendAsync(
        int userId, int conversationId, Guid clientMessageId, string body, CancellationToken ct = default);
}

// Scoped (registered in Program.cs) because it holds the scoped AppDbContext.
public sealed class ChatService(AppDbContext db, TimeProvider time) : IChatService
{
    public const int MaxPageSize = 200;

    // Projections run in SQL: only the columns the DTO needs, joins generated from navigations.
    // Like Prisma's `select`, and it avoids loading whole entities (and N+1 queries).
    private static readonly Expression<Func<Message, ChatMessageDto>> ToMessageDto = m =>
        new ChatMessageDto(m.Id, m.ConversationId, m.SenderId, m.Sender.DisplayName, m.Body, m.SentAt, m.ClientMessageId);

    private static Expression<Func<Conversation, ConversationDto>> ToConversationDto(int userId) => c =>
        new ConversationDto(
            c.Id,
            c.Name,
            c.Members.Count,
            c.Members.Any(m => m.UserId == userId),
            c.Messages.Max(m => (long?)m.Id),
            c.CreatedAt);

    public async Task<IReadOnlyList<ConversationDto>> ListConversationsAsync(int userId, CancellationToken ct = default) =>
        await db.Conversations.AsNoTracking()          // read-only: skip the change tracker
            .OrderBy(c => c.Name)
            .Select(ToConversationDto(userId))
            .ToListAsync(ct);

    public Task<ConversationDto?> GetConversationAsync(int userId, int conversationId, CancellationToken ct = default) =>
        db.Conversations.AsNoTracking()
            .Where(c => c.Id == conversationId)
            .Select(ToConversationDto(userId))
            .SingleOrDefaultAsync(ct);

    public async Task<ConversationDto> CreateConversationAsync(int userId, string name, CancellationToken ct = default)
    {
        var now = time.GetUtcNow();
        var conversation = new Conversation
        {
            Name = name.Trim(),
            CreatedAt = now,
            Members = [new ConversationMember { UserId = userId, JoinedAt = now }],   // the creator joins
        };
        db.Conversations.Add(conversation);
        await db.SaveChangesAsync(ct);                  // fills conversation.Id
        return (await GetConversationAsync(userId, conversation.Id, ct))!;
    }

    public async Task<ConversationDto?> JoinAsync(int userId, int conversationId, CancellationToken ct = default)
    {
        if (!await db.Conversations.AnyAsync(c => c.Id == conversationId, ct)) return null;

        if (!await IsMemberAsync(userId, conversationId, ct))
        {
            db.ConversationMembers.Add(new ConversationMember
            {
                ConversationId = conversationId,
                UserId = userId,
                JoinedAt = time.GetUtcNow(),
            });
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateException e) when (IsUniqueViolation(e)) { /* a parallel join won the race: fine */ }
        }
        return await GetConversationAsync(userId, conversationId, ct);
    }

    public async Task<bool> LeaveAsync(int userId, int conversationId, CancellationToken ct = default)
    {
        if (!await db.Conversations.AnyAsync(c => c.Id == conversationId, ct)) return false;

        // Set-based DELETE in one SQL statement, no load-then-remove round trip (EF Core 7+)
        await db.ConversationMembers
            .Where(m => m.ConversationId == conversationId && m.UserId == userId)
            .ExecuteDeleteAsync(ct);
        return true;
    }

    public Task<bool> IsMemberAsync(int userId, int conversationId, CancellationToken ct = default) =>
        db.ConversationMembers.AnyAsync(m => m.ConversationId == conversationId && m.UserId == userId, ct);

    public async Task<ChatResult<IReadOnlyList<ChatMessageDto>>> GetMessagesAsync(
        int userId, int conversationId, long? afterId, int limit, CancellationToken ct = default)
    {
        if (await CheckAccessAsync(userId, conversationId, ct) is var error and not ChatError.None) return error;

        limit = Math.Clamp(limit, 1, MaxPageSize);
        var inRoom = db.Messages.AsNoTracking().Where(m => m.ConversationId == conversationId);

        // Ids only grow, so "after N" never misses or repeats a message (timestamps could tie or skew).
        List<ChatMessageDto> page = afterId is { } after
            ? await inRoom.Where(m => m.Id > after).OrderBy(m => m.Id).Take(limit).Select(ToMessageDto).ToListAsync(ct)
            : (await inRoom.OrderByDescending(m => m.Id).Take(limit).Select(ToMessageDto).ToListAsync(ct))
                .AsEnumerable().Reverse().ToList();   // newest N, returned oldest-first
        return page;
    }

    public async Task<ChatResult<(ChatMessageDto Message, bool Created)>> SendAsync(
        int userId, int conversationId, Guid clientMessageId, string body, CancellationToken ct = default)
    {
        if (await CheckAccessAsync(userId, conversationId, ct) is var error and not ChatError.None) return error;


        if (await FindSentAsync(userId, clientMessageId, ct) is { } existing) return (existing, false);

        var message = new Message
        {
            ConversationId = conversationId,
            SenderId = userId,
            Body = body.Trim(),
            SentAt = time.GetUtcNow(),
            ClientMessageId = clientMessageId,
        };
        db.Messages.Add(message);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (IsUniqueViolation(e))
        {
            // Two copies of the same retry raced past FindSentAsync; the unique index let one win.
            db.Entry(message).State = EntityState.Detached;
            return ((await FindSentAsync(userId, clientMessageId, ct))!, false);
        }

        return ((await db.Messages.AsNoTracking().Where(m => m.Id == message.Id).Select(ToMessageDto).SingleAsync(ct)), true);
    }

    private async Task<ChatError> CheckAccessAsync(int userId, int conversationId, CancellationToken ct)
    {
        if (!await db.Conversations.AnyAsync(c => c.Id == conversationId, ct)) return ChatError.NotFound;
        return await IsMemberAsync(userId, conversationId, ct) ? ChatError.None : ChatError.NotMember;
    }

    private Task<ChatMessageDto?> FindSentAsync(int userId, Guid clientMessageId, CancellationToken ct) =>
        db.Messages.AsNoTracking()
            .Where(m => m.SenderId == userId && m.ClientMessageId == clientMessageId)
            .Select(ToMessageDto)
            .SingleOrDefaultAsync(ct);

    // SQLITE_CONSTRAINT (19). With SQL Server you'd check SqlException.Number 2601/2627 instead.
    private static bool IsUniqueViolation(DbUpdateException e) =>
        e.InnerException is SqliteException { SqliteErrorCode: 19 };
}
