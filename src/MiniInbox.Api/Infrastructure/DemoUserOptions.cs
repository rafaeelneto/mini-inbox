namespace MiniInbox.Api.Infrastructure;

public sealed class DemoUserOptions
{
    public const string Section = "DemoUser";
    public string Email { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string Password { get; set; } = "";
}