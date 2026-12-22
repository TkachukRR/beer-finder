namespace BeerFinder.Services;

/// <summary>Ids of the beers the visitor likes, in the order they were added.</summary>
public sealed class Favourites(ListStorage storage)
{
    private const string Key = "favoriteIDs";

    private readonly List<int> _ids = [.. storage.Load(Key, AppJsonContext.Default.ListInt32).Distinct()];

    public event Action? Changed;

    public IReadOnlyList<int> Ids => _ids;

    public bool Contains(int id) => _ids.Contains(id);

    public void Toggle(int id)
    {
        if (!_ids.Remove(id))
        {
            _ids.Add(id);
        }

        storage.Save(Key, _ids, AppJsonContext.Default.ListInt32);
        Changed?.Invoke();
    }
}
