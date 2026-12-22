using BeerFinder.Models;

namespace BeerFinder.Services;

public enum CatalogueStatus
{
    Loading,
    Ready,
    Failed,
}

/// <summary>What the list shows: random beers, or the result of a search.</summary>
public sealed partial class Catalogue(IBeerApi api, ILogger<Catalogue> logger) : IDisposable
{
    public const int PageSize = 12;
    public const int RandomSize = 6;

    private CancellationTokenSource? _request;
    private int _page;

    public event Action? Changed;

    public CatalogueStatus Status { get; private set; } = CatalogueStatus.Loading;

    /// <summary>The latest search, also while it is loading. Empty for random beers.</summary>
    public string Query { get; private set; } = "";

    /// <summary>The search that <see cref="Beers"/> belong to.</summary>
    public string ShownQuery { get; private set; } = "";

    /// <summary>The previous beers stay until the answer comes, so the page does not jump.</summary>
    public IReadOnlyList<Beer> Beers { get; private set; } = [];

    public bool HasMore { get; private set; }

    public bool IsLoadingMore { get; private set; }

    public Task ShowRandomAsync() => OpenAsync("");

    public Task SearchAsync(string query) => OpenAsync(query);

    public async Task LoadMoreAsync()
    {
        if (!HasMore || IsLoadingMore || Status != CatalogueStatus.Ready)
        {
            return;
        }

        var token = StartRequest();
        IsLoadingMore = true;
        Changed?.Invoke();
        try
        {
            var added = await LoadAsync(_page + 1, token);
            token.ThrowIfCancellationRequested();

            _page++;
            Beers = [.. Beers.Concat(added).DistinctBy(beer => beer.Id)];
            HasMore = CanHaveMore(added);
        }
        catch (Exception) when (token.IsCancellationRequested)
        {
            return;
        }
        catch (Exception exception)
        {
            LogLoadFailed(logger, exception);
        }

        IsLoadingMore = false;
        Changed?.Invoke();
    }

    public void Dispose()
    {
        _request?.Cancel();
        _request?.Dispose();
        _request = null;
    }

    private async Task OpenAsync(string query)
    {
        var token = StartRequest();
        Query = query;
        Status = CatalogueStatus.Loading;
        IsLoadingMore = false;
        Changed?.Invoke();
        try
        {
            var beers = await LoadAsync(1, token);
            token.ThrowIfCancellationRequested();

            _page = 1;
            Beers = beers;
            HasMore = CanHaveMore(beers);
            Status = CatalogueStatus.Ready;
        }
        catch (Exception) when (token.IsCancellationRequested)
        {
            return;
        }
        catch (Exception exception)
        {
            LogLoadFailed(logger, exception);
            Beers = [];
            HasMore = false;
            Status = CatalogueStatus.Failed;
        }

        ShownQuery = query;
        Changed?.Invoke();
    }

    private Task<IReadOnlyList<Beer>> LoadAsync(int page, CancellationToken cancellationToken) =>
        Query.Length > 0
            ? api.SearchAsync(Query, page, PageSize, cancellationToken)
            : api.GetRandomAsync(RandomSize, cancellationToken);

    // A search page that is not full is the last one, random beers do not end.
    private bool CanHaveMore(IReadOnlyList<Beer> beers) => Query.Length == 0 || beers.Count == PageSize;

    // Only the latest request may change the state, the one before it is cancelled.
    private CancellationToken StartRequest()
    {
        Dispose();
        _request = new CancellationTokenSource();
        return _request.Token;
    }

    [LoggerMessage(LogLevel.Error, "Could not load the beers.")]
    private static partial void LogLoadFailed(ILogger logger, Exception exception);
}
