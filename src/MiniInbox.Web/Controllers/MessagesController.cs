using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using MiniInbox.Web.Hubs;
using MiniInbox.Web.Models;
using MiniInbox.Web.Services;

namespace MiniInbox.Web.Controllers;

[ApiController]
[Route("api/messages")]
[Authorize]
[AutoValidateAntiforgeryToken]
public sealed class MessagesController(IMessageService messages, IHubContext<InboxHub, IInboxClient> hub) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<MessageDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MessageDto>>> List(CancellationToken ct)
        => Ok(await messages.GetAllAsync(ct));

    [HttpGet("{id:guid}")]
    [ProducesResponseType<MessageDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MessageDto>> GetById(Guid id, CancellationToken ct)
        => await messages.GetByIdAsync(id, ct) is { } message ? Ok(message) : NotFound();

    [HttpPost]
    [ProducesResponseType<MessageDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<MessageDto>(StatusCodes.Status200OK)]   // replayed request
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<MessageDto>> Send(SendMessageRequest request, CancellationToken ct)
    {
        var (message, created) = await messages.SendAsync(request.ClientMessageId!.Value, request.Body, ct);
        if (!created) return Ok(message);

        await hub.Clients.All.MessageReceived(message);
        return CreatedAtAction(nameof(GetById), new { id = message.Id }, message);
    }

    [HttpPost("inbound")]
    [ProducesResponseType<MessageDto>(StatusCodes.Status201Created)]
    [AllowAnonymous, IgnoreAntiforgeryToken]
    public async Task<ActionResult<MessageDto>> SimulateInbound(SimulateInboundRequest request, CancellationToken ct)
    {
        var message = await messages.ReceiveAsync("Ana Souza", request.Body, ct);
        await hub.Clients.All.MessageReceived(message);
        return CreatedAtAction(nameof(GetById), new { id = message.Id }, message);
    }
}