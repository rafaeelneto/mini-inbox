using System.ComponentModel.DataAnnotations;

namespace MiniInbox.Api.Models;

public sealed class LoginRequest
{
    [Required, EmailAddress]
    public string Email { get; init; } = "";

    [Required]
    public string Password { get; init; } = "";
}

public sealed record UserDto(int Id, string Email, string DisplayName);

public sealed record SessionDto(UserDto? User);
