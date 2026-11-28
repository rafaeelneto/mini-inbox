using Microsoft.AspNetCore.Mvc;
using MiniInbox.Web.Models;

namespace MiniInbox.Web.Controllers;

public class InboxController : Controller
{
    // GET /Inbox  (conventional route: {controller=Home}/{action=Index})
    public IActionResult Index()
    {
        var now = DateTimeOffset.UtcNow;

        var vm = new InboxViewModel
        {
            ContactName = "Ana Souza",
            ContactPhone = "+1 555 0100",
            Messages =
            [
                new MessageDto(Guid.NewGuid(), "Ana Souza",
                    "Hi! Is the enrollment deadline still Friday?",
                    MessageDirection.Inbound, now.AddMinutes(-30)),
                new MessageDto(Guid.NewGuid(), "Admissions",
                    "Yes, Friday at 5 pm Eastern.",
                    MessageDirection.Outbound, now.AddMinutes(-25)),
                new MessageDto(Guid.NewGuid(), "Ana Souza",
                    "Thanks! <b>see you</b>",
                    MessageDirection.Inbound, now.AddMinutes(-2)),
            ]
        };

        return View(vm);   // → Views/Inbox/Index.cshtml, with vm as @Model
    }
}