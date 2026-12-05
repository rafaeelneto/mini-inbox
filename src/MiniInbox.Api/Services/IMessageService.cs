using MiniInbox.Api.Models;

namespace MiniInbox.Api.Services;

public interface IMessageService
{
    Task<IReadOnlyList<MessageDto>> GetAllAsync(CancellationToken ct = default);
    Task<MessageDto?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<(MessageDto Message, bool Created)> SendAsync(Guid clientMessageId, string body, CancellationToken ct = default);
    Task<MessageDto> ReceiveAsync(string from, string body, CancellationToken ct = default);
}   