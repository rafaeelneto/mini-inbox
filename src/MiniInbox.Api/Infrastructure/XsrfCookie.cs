using Microsoft.AspNetCore.Antiforgery;

namespace MiniInbox.Api.Infrastructure;

public static class XsrfCookie
{
    public const string Name = "XSRF-TOKEN";

    // Double-submit pattern: the SPA reads this (non-HttpOnly) cookie and echoes it in X-XSRF-TOKEN.
    // The token is tied to the current user, so issue a fresh one after sign-in and sign-out.
    public static void Issue(HttpContext http, IAntiforgery antiforgery)
    {
        var tokens = antiforgery.GetAndStoreTokens(http);
        http.Response.Cookies.Append(Name, tokens.RequestToken!, new CookieOptions
        {
            HttpOnly = false,
            SameSite = SameSiteMode.Strict,
            Secure = http.Request.IsHttps,
        });
    }
}
