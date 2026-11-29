using Microsoft.AspNetCore.Mvc;
using MiniInbox.Web.Models;
using MiniInbox.Web.Services;

namespace MiniInbox.Web.Controllers;

public sealed class InboxController(IMessageService messages) : Controller
{
    public async Task<IActionResult> Index()
    {
        var vm = new InboxViewModel
        {
            Messages = await messages.GetAllAsync(),
            ContactName = "Ana Souza",
            ContactPhone = "+1 (555) 123-4567"
        };
        

        return View(vm);
    }
}