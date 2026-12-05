using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MiniInbox.Web.Models;
using MiniInbox.Web.Services;

namespace MiniInbox.Web.Controllers;

public sealed class InjectionController() : Controller
{
    public async Task<IActionResult> Index()
    {
        return View();
    }
}