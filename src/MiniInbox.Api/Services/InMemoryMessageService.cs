using MiniInbox.Api.Models;

namespace MiniInbox.Api.Services;

public sealed class InMemoryMessageService : IMessageService
{
    private readonly List<MessageDto> _messages = [];
    private readonly Lock _gate = new();
    private readonly TimeProvider _time;

    public InMemoryMessageService(TimeProvider time)
    {
        _time = time;
        var now = time.GetUtcNow();
        _messages.Add(new MessageDto(Guid.NewGuid(), "Ana Souza",
            "Hi! Is the enrollment deadline still Friday?", MessageDirection.Inbound, now.AddMinutes(-30)));
        _messages.Add(new MessageDto(Guid.NewGuid(), "Admissions",
            "Yes, Friday at 5 pm Eastern.", MessageDirection.Outbound, now.AddMinutes(-25)));
    }

    public Task<IReadOnlyList<MessageDto>> GetAllAsync(CancellationToken ct = default)
    {
        lock (_gate)
        {
            // Return a COPY, never the live list
            IReadOnlyList<MessageDto> snapshot = _messages.OrderBy(m => m.SentAt).ToList();
            return Task.FromResult(snapshot);
        }
    }

    public Task<MessageDto?> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        lock (_gate)
            return Task.FromResult(_messages.FirstOrDefault(m => m.Id == id));
    }


    public Task<(MessageDto Message, bool Created)> SendAsync(Guid clientMessageId, string body, CancellationToken ct = default)
    {
        lock (_gate)
        {
            if (_messages.FirstOrDefault(m => m.ClientMessageId == clientMessageId) is { } existing)
                return Task.FromResult((existing, false));

            var message = new MessageDto(Guid.NewGuid(), "Admissions", body.Trim(),
                MessageDirection.Outbound, _time.GetUtcNow(), clientMessageId);
            _messages.Add(message);
            return Task.FromResult((message, true));
        }
    }

    public Task<MessageDto> ReceiveAsync(string from, string body, CancellationToken ct = default)
    {
        var message = new MessageDto(Guid.NewGuid(), from, body.Trim(),
            MessageDirection.Inbound, _time.GetUtcNow());
        lock (_gate) _messages.Add(message);
        return Task.FromResult(message);
    }
}