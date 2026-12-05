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
    Task PresenceChanged(PresenceChangedDto change);
    Task UserTyping(TypingDto typing);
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
    private PresenceUserDto Me => new(UserId, Context.User!.Identity?.Name ?? "");

    public override async Task OnConnectedAsync()
    {
        connections.Add(Context.ConnectionId, UserId, Me.DisplayName);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        // SignalR already removed the connection from its groups; we clean up our own bookkeeping
        // and tell each room this user just disappeared from (unless another tab keeps them there).
        foreach (var conversationId in connections.Remove(Context.ConnectionId))
            await Clients.Group(ChatGroups.Conversation(conversationId))
                .PresenceChanged(new PresenceChangedDto(conversationId, Me, IsOnline: false));
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>
    /// Start receiving a conversation's events on this connection, and get who is present right now.
    /// Groups don't survive a reconnect: the client must call this again after every reconnect.
    /// </summary>
    public async Task<IReadOnlyList<PresenceUserDto>> JoinConversation(int conversationId)
    {
        if (!await chat.IsMemberAsync(UserId, conversationId, Context.ConnectionAborted))
            throw new HubException("Join this conversation first.");   // HubException text reaches the client;
                                                                        // any other exception is masked as a generic error
        var group = ChatGroups.Conversation(conversationId);
        await Groups.AddToGroupAsync(Context.ConnectionId, group);

        if (connections.Joined(Context.ConnectionId, conversationId))   // first tab of this user in the room
            await Clients.OthersInGroup(group).PresenceChanged(new PresenceChangedDto(conversationId, Me, IsOnline: true));

        // Snapshot for the caller; later changes arrive as PresenceChanged deltas.
        return [.. connections.UsersIn(conversationId).Select(u => new PresenceUserDto(u.UserId, u.DisplayName))];
    }

    public async Task LeaveConversation(int conversationId)
    {
        var group = ChatGroups.Conversation(conversationId);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, group);
        if (connections.Left(Context.ConnectionId, conversationId))      // their last tab left the room
            await Clients.Group(group).PresenceChanged(new PresenceChangedDto(conversationId, Me, IsOnline: false));
    }

    /// <summary>"I'm typing" ping. The client sends it every few seconds while typing; it expires on its own.</summary>
    public async Task Typing(int conversationId)
    {
        // Authorization without a database hit: only a connection that passed JoinConversation is in
        // the room. The throttle stops a buggy or hostile client from flooding the group.
        if (!connections.IsInConversation(Context.ConnectionId, conversationId)) return;
        if (!connections.TryMarkTyping(Context.ConnectionId, conversationId)) return;

        // OthersInGroup skips this connection, not the user's other tabs: the client ignores its own user id.
        await Clients.OthersInGroup(ChatGroups.Conversation(conversationId)).UserTyping(new TypingDto(conversationId, Me));
    }
}
