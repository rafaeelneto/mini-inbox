namespace MiniInbox.Api.Hubs;

// Which SignalR connections belong to which user, and which conversation groups each one joined.
// SignalR itself can't answer "what groups is connection X in?", so we keep it ourselves.
//
// SINGLETON: it must outlive the (transient) hub instances. It is in-memory, so it only knows
// about connections on THIS server
public sealed class ConnectionRegistry
{
    private readonly Dictionary<string, Entry> _byConnection = [];
    private readonly Lock _gate = new();   // hub methods run concurrently on many threads

    private sealed record Entry(int UserId, HashSet<int> Conversations);

    public void Add(string connectionId, int userId)
    {
        lock (_gate) _byConnection[connectionId] = new Entry(userId, []);
    }

    /// <summary>Returns the conversations the connection had joined (2d uses them for presence).</summary>
    public IReadOnlyList<int> Remove(string connectionId)
    {
        lock (_gate)
            return _byConnection.Remove(connectionId, out var e) ? [.. e.Conversations] : [];
    }

    public void Joined(string connectionId, int conversationId)
    {
        lock (_gate)
            if (_byConnection.TryGetValue(connectionId, out var e)) e.Conversations.Add(conversationId);
    }

    public void Left(string connectionId, int conversationId)
    {
        lock (_gate)
            if (_byConnection.TryGetValue(connectionId, out var e)) e.Conversations.Remove(conversationId);
    }

    /// <summary>The user's connections currently in the conversation's group (any tab, any device).</summary>
    public IReadOnlyList<string> ConnectionsIn(int userId, int conversationId)
    {
        lock (_gate)
            return [.. _byConnection
                .Where(kv => kv.Value.UserId == userId && kv.Value.Conversations.Contains(conversationId))
                .Select(kv => kv.Key)];
    }
}
