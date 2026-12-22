using BeerFinder.Models;

namespace BeerFinder.Services;

public interface IBeerApi
{
    /// <summary>Raised once, when the service does not answer and the saved catalogue takes over.</summary>
    event Action? SavedDataUsed;

    Task<IReadOnlyList<Beer>> SearchAsync(BeerFilter filter, int page, int perPage, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Beer>> GetByIdsAsync(IReadOnlyCollection<int> ids, CancellationToken cancellationToken = default);

    /// <summary>Can return fewer beers than asked for: the service may repeat itself.</summary>
    Task<IReadOnlyList<Beer>> GetRandomAsync(int count, CancellationToken cancellationToken = default);
}
