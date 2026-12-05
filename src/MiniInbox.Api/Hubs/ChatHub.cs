using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Models;
using MiniInbox.Api.Services;

namespace MiniInbox.Api.Hubs;

// Strongly typed client: server code calls Clients.Group(g).MessageCreated(dto) instead of
// SendAsync("MessageCreated", dto), so a typo in the event name is a compile error.
public interface IChatClient
{
    Task MessageCreated(ChatMessageDto message);
    Task RemovedFromConversation(int conversationId);
}

public static class ChatGroups
{
    public static string Conversation(int id) => $"conversation:{id}";
}

// [Authorize] is checked ONCE, at connect (negotiate + WebSocket upgrade). After that, every
// method still has to check what the user may do: being signed in is not being a member.
//
// A hub is TRANSIENT: a new instance for every call (connect, each invoke, disconnect).
// Never keep state in fields; that is what ConnectionRegistry (singleton) is for.
// Each call also gets its own DI scope, so injecting the scoped IChatService/DbContext is safe.
[Authorize]
public sealed class ChatHub(IChatService chat, ConnectionRegistry connections) : Hub<IChatClient>
{
    private int UserId => Context.User!.GetUserId();

    public override async Task OnConnectedAsync()
    {
        connections.Add(Context.ConnectionId, UserId);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // SignalR already removed the connection from its groups; we clean up our own bookkeeping.
        connections.Remove(Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Start receiving a conversation's events on this connection. Call again after every reconnect.</summary>
    public async Task JoinConversation(int conversationId)
    {
        if (!await chat.IsMemberAsync(UserId, conversationId, Context.ConnectionAborted))
            throw new HubException("Join this conversation first.");   // HubException text reaches the client;
                                                                        // any other exception is masked as a generic error
        await Groups.AddToGroupAsync(Context.ConnectionId, ChatGroups.Conversation(conversationId));
        connections.Joined(Context.ConnectionId, conversationId);
    }

    public async Task LeaveConversation(int conversationId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, ChatGroups.Conversation(conversationId));
        connections.Left(Context.ConnectionId, conversationId);
    }
}
