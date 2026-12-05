namespace MiniInbox.Api.Hubs;

// Which SignalR connections belong to which user, and which conversation groups each one joined.
// SignalR itself can't answer "what groups is connection X in?" or "who is in group G?", so we keep it.
//
// Presence = "has the room open": a user is present in a conversation while at least one of their
// connections (tabs, devices) is in its group. Methods return TRANSITIONS so the hub only broadcasts
// when presence really changes; a second tab joining is not news.
//
// SINGLETON: it must outlive the (transient) hub instances. It is in-memory, so it only knows
// about connections on THIS server; with several servers this state moves to Redis.
public sealed class ConnectionRegistry(TimeProvider time)
{
    public static readonly TimeSpan TypingInterval = TimeSpan.FromSeconds(1);

    private readonly Dictionary<string, Entry> _byConnection = [];
    private readonly Lock _gate = new();   // hub methods run concurrently on many threads

    private sealed record Entry(int UserId, string DisplayName)
    {
        public HashSet<int> Conversations { get; } = [];
        public Dictionary<int, long> LastTyping { get; } = [];   // conversationId -> timestamp
    }

    public void Add(string connectionId, int userId, string displayName)
    {
        lock (_gate) _byConnection[connectionId] = new Entry(userId, displayName);
    }

    /// <summary>Forget the connection. Returns the conversations where its user is now OFFLINE.</summary>
    public IReadOnlyList<int> Remove(string connectionId)
    {
        lock (_gate)
        {
            if (!_byConnection.Remove(connectionId, out var e)) return [];
            return [.. e.Conversations.Where(c => !IsPresentLocked(e.UserId, c))];
        }
    }

    /// <summary>Returns true when this made the user present in the conversation (first connection).</summary>
    public bool Joined(string connectionId, int conversationId)
    {
        lock (_gate)
        {
            if (!_byConnection.TryGetValue(connectionId, out var e)) return false;
            var wasPresent = IsPresentLocked(e.UserId, conversationId);
            e.Conversations.Add(conversationId);
            return !wasPresent;
        }
    }

    /// <summary>Returns true when this made the user absent from the conversation (last connection).</summary>
    public bool Left(string connectionId, int conversationId)
    {
        lock (_gate)
        {
            if (!_byConnection.TryGetValue(connectionId, out var e) || !e.Conversations.Remove(conversationId)) return false;
            return !IsPresentLocked(e.UserId, conversationId);
        }
    }

    public bool IsInConversation(string connectionId, int conversationId)
    {
        lock (_gate)
            return _byConnection.TryGetValue(connectionId, out var e) && e.Conversations.Contains(conversationId);
    }

    /// <summary>Server-side throttle: at most one typing event per connection and room per <see cref="TypingInterval"/>.</summary>
    public bool TryMarkTyping(string connectionId, int conversationId)
    {
        var now = time.GetTimestamp();
        lock (_gate)
        {
            if (!_byConnection.TryGetValue(connectionId, out var e)) return false;
            if (e.LastTyping.TryGetValue(conversationId, out var last) && time.GetElapsedTime(last, now) < TypingInterval)
                return false;
            e.LastTyping[conversationId] = now;
            return true;
        }
    }

    /// <summary>Who has the conversation open right now (each user once, however many tabs).</summary>
    public IReadOnlyList<(int UserId, string DisplayName)> UsersIn(int conversationId)
    {
        lock (_gate)
            return [.. _byConnection.Values
                .Where(e => e.Conversations.Contains(conversationId))
                .Select(e => (e.UserId, e.DisplayName))
                .Distinct()
                .OrderBy(u => u.DisplayName)];
    }

    /// <summary>The user's connections currently in the conversation's group (any tab, any device).</summary>
    public IReadOnlyList<string> ConnectionsIn(int userId, int conversationId)
    {
        lock (_gate)
            return [.. _byConnection
                .Where(kv => kv.Value.UserId == userId && kv.Value.Conversations.Contains(conversationId))
                .Select(kv => kv.Key)];
    }

    public string? DisplayNameOf(int userId)
    {
        lock (_gate)
            return _byConnection.Values.FirstOrDefault(e => e.UserId == userId)?.DisplayName;
    }

    // O(connections) scan: fine for a demo. At scale you'd index userId -> connections.
    private bool IsPresentLocked(int userId, int conversationId) =>
        _byConnection.Values.Any(e => e.UserId == userId && e.Conversations.Contains(conversationId));
}
