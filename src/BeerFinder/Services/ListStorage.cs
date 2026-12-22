using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using Microsoft.JSInterop;

namespace BeerFinder.Services;

/// <summary>
/// Keeps small lists between visits. The storage can be full, switched off or hold something
/// unexpected: the app then works without it and only forgets the lists.
/// </summary>
public sealed partial class ListStorage(IBrowserStorage storage, ILogger<ListStorage> logger)
{
    public List<T> Load<T>(string key, JsonTypeInfo<List<T>> type)
    {
        try
        {
            return storage.Read(key) is { } json ? JsonSerializer.Deserialize(json, type) ?? [] : [];
        }
        catch (Exception exception) when (exception is JSException or JsonException)
        {
            LogFailed(logger, exception, "read", key);
            return [];
        }
    }

    public void Save<T>(string key, List<T> list, JsonTypeInfo<List<T>> type)
    {
        try
        {
            storage.Write(key, JsonSerializer.Serialize(list, type));
        }
        catch (JSException exception)
        {
            LogFailed(logger, exception, "save", key);
        }
    }

    [LoggerMessage(LogLevel.Warning, "Could not {Action} \"{Key}\".")]
    private static partial void LogFailed(ILogger logger, Exception exception, string action, string key);
}
