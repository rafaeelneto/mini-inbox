using System.ComponentModel.DataAnnotations;

namespace MiniInbox.Web.Models;

public sealed class SendMessageRequest
{
    [Required, StringLength(1600)]   // about 10 SMS segments
    public string Body { get; init; } = "";
}