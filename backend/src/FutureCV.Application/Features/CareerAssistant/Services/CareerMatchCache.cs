using System.Collections.Concurrent;
using FutureCV.Application.Features.AiMatching.DTOs;

namespace FutureCV.Application.Features.CareerAssistant.Services;

public interface ICareerMatchCache
{
    bool TryGet(string key, out AiMatchResultDto? result);
    void Store(string key, AiMatchResultDto result);
}

public sealed class InMemoryCareerMatchCache(TimeProvider? timeProvider = null) : ICareerMatchCache
{
    private const int MaxEntries = 512;
    private static readonly TimeSpan EntryTtl = TimeSpan.FromMinutes(15);

    private readonly ConcurrentDictionary<string, CacheEntry> _entries = new(StringComparer.Ordinal);
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    private sealed record CacheEntry(AiMatchResultDto Result, DateTimeOffset ExpiresAt, DateTimeOffset LastStoredAt);

    public bool TryGet(string key, out AiMatchResultDto? result)
    {
        var now = _timeProvider.GetUtcNow();
        if (_entries.TryGetValue(key, out var entry))
        {
            if (entry.ExpiresAt > now)
            {
                result = entry.Result;
                return true;
            }

            _entries.TryRemove(new KeyValuePair<string, CacheEntry>(key, entry));
        }

        result = null;
        return false;
    }

    public void Store(string key, AiMatchResultDto result)
    {
        var now = _timeProvider.GetUtcNow();
        if (_entries.Count >= MaxEntries && !_entries.ContainsKey(key))
        {
            EvictStaleOrOldest(now);
        }

        _entries[key] = new CacheEntry(result, now.Add(EntryTtl), now);
    }

    private void EvictStaleOrOldest(DateTimeOffset now)
    {
        foreach (var pair in _entries)
        {
            if (pair.Value.ExpiresAt <= now)
            {
                _entries.TryRemove(pair);
            }
        }

        if (_entries.Count < MaxEntries)
            return;

        var removeCount = Math.Max(1, _entries.Count - MaxEntries + 1);
        foreach (var pair in _entries.OrderBy(x => x.Value.LastStoredAt).Take(removeCount).ToList())
        {
            _entries.TryRemove(pair);
        }
    }
}
