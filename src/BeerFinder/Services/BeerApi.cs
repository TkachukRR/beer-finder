using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using BeerFinder.Models;

namespace BeerFinder.Services;

/// <summary>
/// Client of PunkAPI v3, https://github.com/alxiw/punkapi. When the service does not answer,
/// the saved catalogue takes over until the page is reloaded.
/// </summary>
public sealed partial class BeerApi(HttpClient http, ILogger<BeerApi> logger) : IBeerApi
{
    public const string ApiUrl = "https://punkapi.dev/api/v3";

    private const string SavedBeersUrl = "data/beers.json";

    private const string PatternCharacters = @"\^$.*+?()[]{}|";

    // The service refuses a page of fewer than 10 or more than 80 beers.
    private const int MaxPerPage = 80;

    private static readonly TimeSpan _timeout = TimeSpan.FromSeconds(8);

    private Task<List<Beer>>? _savedBeers;

    public event Action? SavedDataUsed;

    private bool IsServiceUsed => _savedBeers is null or { IsFaulted: true } or { IsCanceled: true };

    public static string? GetPhotoUrl(Beer beer) => beer.Image is null ? null : $"{ApiUrl}/images/{beer.Image}";

    public async Task<IReadOnlyList<Beer>> SearchAsync(
        BeerFilter filter, int page, int perPage, CancellationToken cancellationToken = default)
    {
        // The service puts the name into a regular expression without escaping it.
        var name = string.Concat(filter.Name.Where(letter => !PatternCharacters.Contains(letter))).Trim();
        if (name.Length == 0 && filter.Name.Length > 0)
        {
            return [];
        }

        return await RequestAsync(
            token => GetAsync(
                $"{ApiUrl}/beers?page={page}&per_page={perPage}{GetConditions(filter with { Name = name })}",
                AppJsonContext.Default.ListBeer,
                token),
            beers => [.. beers
                .Where(beer => IsMatch(beer, filter with { Name = name }))
                .Skip((page - 1) * perPage)
                .Take(perPage)],
            cancellationToken);
    }

    public Task<IReadOnlyList<Beer>> GetByIdsAsync(
        IReadOnlyCollection<int> ids, CancellationToken cancellationToken = default) =>
        RequestAsync(
            async token =>
            {
                var pages = await Task.WhenAll(ids.Chunk(MaxPerPage).Select(part => GetAsync(
                    $"{ApiUrl}/beers?page=1&per_page={MaxPerPage}&ids={string.Join(',', part)}",
                    AppJsonContext.Default.ListBeer,
                    token)));
                return [.. pages.SelectMany(beers => beers)];
            },
            beers => [.. beers.Where(beer => ids.Contains(beer.Id))],
            cancellationToken);

    public Task<IReadOnlyList<Beer>> GetRandomAsync(int count, CancellationToken cancellationToken = default) =>
        RequestAsync(
            async token =>
            {
                var beers = await Task.WhenAll(Enumerable.Range(0, count).Select(_ =>
                    GetAsync($"{ApiUrl}/beers/random", AppJsonContext.Default.Beer, token)));
                return [.. beers.DistinctBy(beer => beer.Id)];
            },
            beers => Random.Shared.GetItems(beers.ToArray(), count).DistinctBy(beer => beer.Id).ToList(),
            cancellationToken);

    private static string GetConditions(BeerFilter filter)
    {
        (string Name, string? Value)[] conditions =
        [
            ("beer_name", filter.Name),
            ("food", filter.Food),
            ("abv_gt", filter.Strength.Over?.ToString(CultureInfo.InvariantCulture)),
            ("abv_lt", filter.Strength.Under?.ToString(CultureInfo.InvariantCulture)),
            ("ibu_gt", filter.Bitterness.Over?.ToString(CultureInfo.InvariantCulture)),
            ("ibu_lt", filter.Bitterness.Under?.ToString(CultureInfo.InvariantCulture)),
        ];
        return string.Concat(conditions
            .Where(condition => !string.IsNullOrEmpty(condition.Value))
            .Select(condition => $"&{condition.Name}={Uri.EscapeDataString(condition.Value!)}"));
    }

    // The same conditions for the saved catalogue.
    private static bool IsMatch(Beer beer, BeerFilter filter) =>
        beer.Name.Contains(filter.Name, StringComparison.OrdinalIgnoreCase)
        && filter.Strength.Contains(beer.Abv)
        && filter.Bitterness.Contains(beer.Ibu)
        && (filter.Food.Length == 0
            || beer.FoodPairing.Any(food => food.Contains(filter.Food, StringComparison.OrdinalIgnoreCase)));

    private async Task<IReadOnlyList<Beer>> RequestAsync(
        Func<CancellationToken, Task<List<Beer>>> fromService,
        Func<List<Beer>, List<Beer>> fromSaved,
        CancellationToken cancellationToken)
    {
        if (IsServiceUsed)
        {
            try
            {
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                timeout.CancelAfter(_timeout);
                return await fromService(timeout.Token);
            }
            catch (Exception exception) when (
                exception is HttpRequestException or JsonException or OperationCanceledException
                && !cancellationToken.IsCancellationRequested)
            {
                LogServiceUnavailable(logger, exception);
            }
        }

        var beers = await LoadSavedBeersAsync().WaitAsync(cancellationToken);
        return fromSaved(beers);
    }

    // Requests that fail at the same time share one load of the file. A failed load is not kept.
    private Task<List<Beer>> LoadSavedBeersAsync() =>
        _savedBeers = IsServiceUsed ? ReadSavedBeersAsync() : _savedBeers!;

    private async Task<List<Beer>> ReadSavedBeersAsync()
    {
        var beers = await GetAsync(SavedBeersUrl, AppJsonContext.Default.ListBeer, CancellationToken.None);
        SavedDataUsed?.Invoke();
        return beers;
    }

    private async Task<T> GetAsync<T>(string url, JsonTypeInfo<T> type, CancellationToken cancellationToken) =>
        await http.GetFromJsonAsync(url, type, cancellationToken)
        ?? throw new JsonException($"{url} answered null.");

    [LoggerMessage(LogLevel.Warning, "PunkAPI is not available, using the saved catalogue.")]
    private static partial void LogServiceUnavailable(ILogger logger, Exception exception);
}
