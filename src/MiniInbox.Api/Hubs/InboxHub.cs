using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Hubs;

public interface IInboxClient
{
    Task MessageReceived(MessageDto message);
}

[Authorize]
public sealed class InboxHub : Hub<IInboxClient>
{

}