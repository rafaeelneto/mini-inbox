using Microsoft.AspNetCore.Mvc;
using MiniInbox.Web.Models;
using MiniInbox.Web.Services;

namespace MiniInbox.Web.Controllers;

[ApiController]
[Route("api/messages")]
public sealed class MessagesController(IMessageService messages) : ControllerBase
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
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<MessageDto>> Send(SendMessageRequest request, CancellationToken ct)
    {
        var created = await messages.SendAsync(request.Body, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }
}