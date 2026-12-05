using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Models;
using MiniInbox.Api.Services;

namespace MiniInbox.Api.Controllers;


[ApiController]
[Route("api/conversations")]
[Authorize]
[AutoValidateAntiforgeryToken]
public sealed class ConversationsController(IChatService chat) : ControllerBase
{
    private int UserId => User.GetUserId();

    [HttpGet]
    public Task<IReadOnlyList<ConversationDto>> List(CancellationToken ct)
        => chat.ListConversationsAsync(UserId, ct);

    [HttpGet("{id:int}")]
    [ProducesResponseType<ConversationDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ConversationDto>> Get(int id, CancellationToken ct)
        => await chat.GetConversationAsync(UserId, id, ct) is { } c ? c : NotFound();

    [HttpPost]
    [ProducesResponseType<ConversationDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ConversationDto>> Create(CreateConversationRequest request, CancellationToken ct)
    {
        var c = await chat.CreateConversationAsync(UserId, request.Name, ct);
        return CreatedAtAction(nameof(Get), new { id = c.Id }, c);
    }

    [HttpPost("{id:int}/join")]
    [ProducesResponseType<ConversationDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ConversationDto>> Join(int id, CancellationToken ct)
        => await chat.JoinAsync(UserId, id, ct) is { } c ? c : NotFound();

    [HttpPost("{id:int}/leave")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Leave(int id, CancellationToken ct)
        => await chat.LeaveAsync(UserId, id, ct) ? NoContent() : NotFound();

    /// <summary>Latest messages, or with afterId only the ones after it (catch-up after a reconnect).</summary>
    [HttpGet("{id:int}/messages")]
    [ProducesResponseType<IReadOnlyList<ChatMessageDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ChatMessageDto>>> Messages(
        int id, [FromQuery] long? afterId, CancellationToken ct, [FromQuery] int limit = 50)
        => ToAction(await chat.GetMessagesAsync(UserId, id, afterId, limit, ct), page => Ok(page));

    [HttpPost("{id:int}/messages")]
    [ProducesResponseType<ChatMessageDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ChatMessageDto>(StatusCodes.Status200OK)]   // replayed request
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ChatMessageDto>> Send(int id, SendChatMessageRequest request, CancellationToken ct)
    {
        var result = await chat.SendAsync(UserId, id, request.ClientMessageId!.Value, request.Body, ct);
        return ToAction(result, r => r.Created
            ? StatusCode(StatusCodes.Status201Created, r.Message)
            : Ok(r.Message));
        // Step 2c: after a Created send, broadcast to the conversation's SignalR group.
    }

    // Rooms are listed openly, so their existence is no secret: 403 (not 404) for non-members is honest.
    private ActionResult ToAction<T>(ChatResult<T> result, Func<T, ActionResult> ok) => result.Error switch
    {
        ChatError.None => ok(result.Value!),
        ChatError.NotFound => NotFound(),
        ChatError.NotMember => Problem(title: "Join this conversation first.", statusCode: StatusCodes.Status403Forbidden),
        _ => throw new ArgumentOutOfRangeException(nameof(result)),
    };
}
