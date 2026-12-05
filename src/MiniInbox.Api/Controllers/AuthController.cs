using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using MiniInbox.Api.Infrastructure;
using MiniInbox.Api.Models;

namespace MiniInbox.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IOptions<DemoUserOptions> demoUser, IAntiforgery antiforgery) : ControllerBase
{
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
        var user = demoUser.Value;
        var emailOk = string.Equals(request.Email, user.Email, StringComparison.OrdinalIgnoreCase);
        var passwordOk = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(request.Password), Encoding.UTF8.GetBytes(user.Password));

        if (!emailOk || !passwordOk)
            return Problem(title: "Email or password is incorrect.", statusCode: StatusCodes.Status401Unauthorized);

        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, user.Email), new Claim(ClaimTypes.Name, user.DisplayName),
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
        p.Identity?.IsAuthenticated == true
            ? new UserDto(p.FindFirstValue(ClaimTypes.Email) ?? p.FindFirstValue(ClaimTypes.NameIdentifier)!,
                          p.Identity.Name ?? "")
            : null;
}
