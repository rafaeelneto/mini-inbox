using MiniInbox.Web.Models;

namespace MiniInbox.Web.Services;

public interface IMessageService
{
    Task<IReadOnlyList<MessageDto>> GetAllAsync(CancellationToken ct = default);
    Task<MessageDto?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<MessageDto> SendAsync(string body, CancellationToken ct = default);
}