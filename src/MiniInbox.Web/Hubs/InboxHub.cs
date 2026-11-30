using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using MiniInbox.Web.Models;

namespace MiniInbox.Web.Hubs;

public interface IInboxClient
{
    Task MessageReceived(MessageDto message);
}

[Authorize]
public sealed class InboxHub : Hub<IInboxClient>
{

}