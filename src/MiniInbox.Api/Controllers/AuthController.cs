using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MiniInbox.Api.Data;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(AppDbContext db, IPasswordHasher<User> hasher, IAntiforgery antiforgery) : ControllerBase
{
    // Hash of a random string. When the email is unknown we still verify against it, so a wrong
    // email takes as long as a wrong password and response time can't reveal which emails exist.
    private static readonly string DummyHash =
        new PasswordHasher<User>().HashPassword(null!, Guid.NewGuid().ToString());

    // The SPA calls this on boot: tells it who is signed in and plants the XSRF-TOKEN cookie.
    [HttpGet("session"), AllowAnonymous]
    public ActionResult<SessionDto> Session()
    {
        XsrfCookie.Issue(HttpContext, antiforgery);
        return new SessionDto(ToUser(User));
    }

    [HttpPost("login"), AllowAnonymous, ValidateAntiForgeryToken]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserDto>> Login(LoginRequest request)
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == request.Email);  // NOCASE collation
        var result = hasher.VerifyHashedPassword(user!, user?.PasswordHash ?? DummyHash, request.Password);

        if (user is null || result == PasswordVerificationResult.Failed)
            return Problem(title: "Email or password is incorrect.", statusCode: StatusCodes.Status401Unauthorized);

        if (result == PasswordVerificationResult.SuccessRehashNeeded)   // hash format/iterations upgraded
        {
            user.PasswordHash = hasher.HashPassword(user, request.Password);
            await db.SaveChangesAsync();
        }

        // NameIdentifier = the database id. SignalR uses this claim as Context.UserIdentifier,
        // which is what Clients.User(id) targets later.
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()), new Claim(ClaimTypes.Name, user.DisplayName),
             new Claim(ClaimTypes.Email, user.Email)],
            CookieAuthenticationDefaults.AuthenticationScheme));

        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);

        // SignInAsync only writes the Set-Cookie header; HttpContext.User is still anonymous for
        // THIS request. Swap it so the new antiforgery token is bound to the signed-in user.
        HttpContext.User = principal;
        XsrfCookie.Issue(HttpContext, antiforgery);

        return ToUser(principal)!;
    }

    [HttpPost("logout"), Authorize, ValidateAntiForgeryToken]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity());
        XsrfCookie.Issue(HttpContext, antiforgery);
        return NoContent();
    }

    private static UserDto? ToUser(ClaimsPrincipal p) =>
        p.Identity?.IsAuthenticated == true && int.TryParse(p.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? new UserDto(id, p.FindFirstValue(ClaimTypes.Email) ?? "", p.Identity.Name ?? "")
            : null;
}
