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
