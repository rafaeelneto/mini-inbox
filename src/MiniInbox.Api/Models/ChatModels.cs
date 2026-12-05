using System.ComponentModel.DataAnnotations;

namespace MiniInbox.Api.Models;

public sealed record ConversationDto(
    int Id,
    string Name,
    int MemberCount,
    bool IsMember,
    long? LastMessageId,
    DateTimeOffset CreatedAt);

public sealed record ChatMessageDto(
    long Id,
    int ConversationId,
    int SenderId,
    string SenderName,
    string Body,
    DateTimeOffset SentAt,
    Guid ClientMessageId);

public sealed class CreateConversationRequest
{
    [Required, StringLength(100, MinimumLength = 1)]
    public string Name { get; init; } = "";
}

public sealed class SendChatMessageRequest
{
    [Required]
    public Guid? ClientMessageId { get; init; }   // nullable + [Required]: a missing id is a 400, not Guid.Empty

    [Required, StringLength(2000)]
    public string Body { get; init; } = "";
}


public sealed record PresenceUserDto(int Id, string DisplayName);

/// <summary>Sent only on transitions: first connection of a user in a room (online) or last one gone (offline).</summary>
public sealed record PresenceChangedDto(int ConversationId, PresenceUserDto User, bool IsOnline);

public sealed record TypingDto(int ConversationId, PresenceUserDto User);
