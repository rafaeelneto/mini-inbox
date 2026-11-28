namespace MiniInbox.Web.Models;

public enum MessageDirection { Inbound, Outbound }

// A record: immutable data type with value equality. Ideal for DTOs.
public record MessageDto(
    Guid Id,
    string From,
    string Body,
    MessageDirection Direction,
    DateTimeOffset SentAt);

// A class with init-only properties: the data the view needs, nothing more.
public class InboxViewModel
{
    public required string ContactName { get; init; }
    public required string ContactPhone { get; init; }
    public IReadOnlyList<MessageDto> Messages { get; init; } = [];

    // Computed property, like a getter / Vue computed
    public int InboundCount => Messages.Count(m => m.Direction == MessageDirection.Inbound);
}