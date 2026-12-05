using System.Security.Claims;

namespace MiniInbox.Api.Infrastructure;

public static class ClaimsPrincipalExtensions
{
    // Only called behind [Authorize], where AuthController always put the database id in NameIdentifier.
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? throw new InvalidOperationException("No user id claim; is the endpoint [Authorize]?"));
}
