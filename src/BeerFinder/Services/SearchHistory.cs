namespace BeerFinder.Services;

/// <summary>The latest searches, the newest first.</summary>
public sealed class SearchHistory(ListStorage storage)
{
    private const string Key = "searches";
    private const int MaxLength = 5;

    private List<string> _queries =
        [.. storage.Load(Key, AppJsonContext.Default.ListString).Where(query => query is not null).Take(MaxLength)];

    public IReadOnlyList<string> Queries => _queries;

    public void Add(string query)
    {
        var added = query.ToLowerInvariant();
        // The search runs while the visitor types, so "pun" is only a step to "punk".
        var isContinued = _queries is [var latest, ..] && added.StartsWith(latest, StringComparison.Ordinal);
        var others = _queries.Skip(isContinued ? 1 : 0).Where(item => item != added);

        _queries = [.. others.Prepend(added).Take(MaxLength)];
        storage.Save(Key, _queries, AppJsonContext.Default.ListString);
    }
}
