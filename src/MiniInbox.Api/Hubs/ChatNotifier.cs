using Microsoft.AspNetCore.SignalR;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Hubs;

public interface IChatNotifier
{
    Task MessageCreatedAsync(ChatMessageDto message, CancellationToken ct = default);
    Task UserLeftAsync(int userId, int conversationId, CancellationToken ct = default);
}

public sealed class ChatNotifier(IHubContext<ChatHub, IChatClient> hub, ConnectionRegistry connections) : IChatNotifier
{
    public Task MessageCreatedAsync(ChatMessageDto message, CancellationToken ct = default) =>
        hub.Clients.Group(ChatGroups.Conversation(message.ConversationId)).MessageCreated(message);

    public async Task UserLeftAsync(int userId, int conversationId, CancellationToken ct = default)
    {
        var group = ChatGroups.Conversation(conversationId);
        var name = connections.DisplayNameOf(userId);   // read before removing: null if they have no connections
        var wentOffline = false;
        foreach (var connectionId in connections.ConnectionsIn(userId, conversationId))
        {
            await hub.Groups.RemoveFromGroupAsync(connectionId, group, ct);
            wentOffline |= connections.Left(connectionId, conversationId);
        }
        if (wentOffline && name is not null)
            await hub.Clients.Group(group).PresenceChanged(
                new PresenceChangedDto(conversationId, new PresenceUserDto(userId, name), IsOnline: false));
        await hub.Clients.User(userId.ToString()).RemovedFromConversation(conversationId);  // all their tabs
    }
}
