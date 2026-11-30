using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniInbox.Web.Models;
using MiniInbox.Web.Services;

namespace MiniInbox.Web.Controllers;

[Authorize]
public sealed class InboxController(IMessageService messages, IAntiforgery antiforgery) : Controller
{
    public async Task<IActionResult> Index()
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);
        Response.Cookies.Append("XSRF-TOKEN", tokens.RequestToken!, new CookieOptions
        {
            HttpOnly = false,
            SameSite = SameSiteMode.Strict,
            Secure = Request.IsHttps,
        });

        var vm = new InboxViewModel
        {
            Messages = await messages.GetAllAsync(),
            ContactName = "Ana Souza",
            ContactPhone = "+1 (555) 123-4567"
        };


        return View(vm);
    }
}