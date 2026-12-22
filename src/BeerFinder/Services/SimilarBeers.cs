using BeerFinder.Models;

namespace BeerFinder.Services;

/// <summary>Finds beers that are close in strength, bitterness and colour.</summary>
public sealed class SimilarBeers(IBeerApi api)
{
    public const int Count = 3;

    // How far a beer may be, and what counts as one step of difference.
    private const double AbvStep = 1;
    private const double IbuStep = 15;
    private const double EbcStep = 20;

    public async Task<IReadOnlyList<Beer>> FindAsync(Beer beer, CancellationToken cancellationToken = default)
    {
        var filter = new BeerFilter
        {
            Strength = Around(beer.Abv, AbvStep),
            Bitterness = Around(beer.Ibu, IbuStep),
        };
        if (filter.IsEmpty)
        {
            return [];
        }

        // One page of the largest size: enough to choose from, and one request.
        var beers = await api.SearchAsync(filter, 1, BeerApi.MaxPerPage, cancellationToken);
        return [.. beers
            .Where(other => other.Id != beer.Id)
            .OrderBy(other => GetDistance(beer, other))
            .Take(Count)];
    }

    private static ValueRange Around(double? value, double step) => value is { } center
        ? new ValueRange("Similar", Math.Round(center - step, 2), Math.Round(center + step, 2))
        : ValueRange.Any;

    private static double GetDistance(Beer one, Beer other) =>
        GetSteps(one.Abv, other.Abv, AbvStep)
        + GetSteps(one.Ibu, other.Ibu, IbuStep)
        + GetSteps(one.Ebc, other.Ebc, EbcStep);

    // An unknown value counts as one step, neither close nor far.
    private static double GetSteps(double? one, double? other, double step) =>
        one is { } a && other is { } b ? Math.Abs(a - b) / step : 1;
}
