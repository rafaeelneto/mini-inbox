namespace MiniInbox.Api.Models;

public enum MessageDirection { Inbound, Outbound }

public record MessageDto(
    Guid Id,
    string From,
    string Body,
    MessageDirection Direction,
    DateTimeOffset SentAt,
    Guid? ClientMessageId = null);
