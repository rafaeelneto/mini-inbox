using System.ComponentModel.DataAnnotations;

namespace MiniInbox.Api.Models;

public sealed class SendMessageRequest
{
    [Required]
    public Guid? ClientMessageId { get; init; }

    [Required, StringLength(1600)]   // about 10 SMS segments
    public string Body { get; init; } = "";
}

public sealed class SimulateInboundRequest
{
    [Required, StringLength(1600)]
    public string Body { get; init; } = "";
}