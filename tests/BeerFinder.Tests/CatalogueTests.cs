using BeerFinder.Models;
using BeerFinder.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace BeerFinder.Tests;

public sealed class CatalogueTests : IDisposable
{
    private readonly FakeBeerApi _api = new();
    private readonly Catalogue _catalogue;

    public CatalogueTests() => _catalogue = new Catalogue(_api, NullLogger<Catalogue>.Instance);

    public void Dispose() => _catalogue.Dispose();

    [Fact]
    public async Task Random_beers_always_have_more()
    {
        var show = _catalogue.OpenAsync(BeerFilter.Empty);
        Assert.Equal(CatalogueStatus.Loading, _catalogue.Status);
        _api.Requests[0].Answer.SetResult(Beers.Range(1, 2));
        await show;

        Assert.Equal(CatalogueStatus.Ready, _catalogue.Status);
        Assert.Equal(2, _catalogue.Beers.Count);
        Assert.True(_catalogue.HasMore);
    }

    [Fact]
    public async Task New_search_starts_from_the_first_page()
    {
        await SearchAsync("stout", Catalogue.PageSize);
        await LoadMoreAsync(Catalogue.PageSize + 1, Catalogue.PageSize);
        await SearchAsync("lager", 1);

        Assert.Equal(["stout 1", "stout 2", "lager 1"], _api.Requests.Select(item => item.Request));
        Assert.Single(_catalogue.Beers);
        Assert.False(_catalogue.HasMore);
    }

    [Fact]
    public async Task Late_answer_of_an_older_search_is_ignored()
    {
        var older = _catalogue.OpenAsync(new BeerFilter { Name = "stout" });
        var newer = _catalogue.OpenAsync(new BeerFilter { Name = "lager" });
        _api.Requests[1].Answer.SetResult(Beers.Range(1, 1));
        _api.Requests[0].Answer.SetResult(Beers.Range(50, 5));
        await Task.WhenAll(older, newer);

        Assert.Equal("lager", _catalogue.ShownFilter.Name);
        Assert.Equal([1], _catalogue.Beers.Select(beer => beer.Id));
    }

    [Fact]
    public async Task Late_error_of_an_older_search_is_ignored()
    {
        var older = _catalogue.OpenAsync(new BeerFilter { Name = "stout" });
        var newer = _catalogue.OpenAsync(new BeerFilter { Name = "lager" });
        _api.Requests[0].Answer.SetException(new HttpRequestException("Down"));
        _api.Requests[1].Answer.SetResult(Beers.Range(1, 1));
        await Task.WhenAll(older, newer);

        Assert.Equal(CatalogueStatus.Ready, _catalogue.Status);
    }

    [Fact]
    public async Task Previous_beers_stay_while_a_search_is_loading()
    {
        await SearchAsync("stout", 3);
        var search = _catalogue.OpenAsync(new BeerFilter { Name = "lager" });

        Assert.Equal(("lager", "stout", 3), (_catalogue.Filter.Name, _catalogue.ShownFilter.Name, _catalogue.Beers.Count));

        _api.Requests[1].Answer.SetResult([]);
        await search;
        Assert.Empty(_catalogue.Beers);
    }

    [Fact]
    public async Task Next_page_is_added_once_and_without_repeats()
    {
        await SearchAsync("stout", Catalogue.PageSize);
        var first = _catalogue.LoadMoreAsync();
        var second = _catalogue.LoadMoreAsync();
        _api.Requests[1].Answer.SetResult(Beers.Range(Catalogue.PageSize, 2));
        await Task.WhenAll(first, second);

        Assert.Equal(2, _api.Requests.Count);
        Assert.Equal(Catalogue.PageSize + 1, _catalogue.Beers.Count);
        Assert.False(_catalogue.HasMore);
    }

    [Fact]
    public async Task Failed_next_page_keeps_the_beers_and_can_be_repeated()
    {
        await SearchAsync("stout", Catalogue.PageSize);
        var failed = _catalogue.LoadMoreAsync();
        _api.Requests[1].Answer.SetException(new HttpRequestException("Down"));
        await failed;

        Assert.Equal(Catalogue.PageSize, _catalogue.Beers.Count);
        Assert.False(_catalogue.IsLoadingMore);

        await LoadMoreAsync(100, 1);
        Assert.Equal(["stout 2", "stout 2"], _api.Requests.Skip(1).Select(item => item.Request));
    }

    [Fact]
    public async Task Failed_search_shows_no_beers()
    {
        await SearchAsync("stout", 3);
        var search = _catalogue.OpenAsync(new BeerFilter { Name = "lager" });
        _api.Requests[1].Answer.SetException(new HttpRequestException("Down"));
        await search;

        Assert.Equal(CatalogueStatus.Failed, _catalogue.Status);
        Assert.Empty(_catalogue.Beers);
        Assert.False(_catalogue.HasMore);
    }

    private async Task SearchAsync(string query, int found)
    {
        var search = _catalogue.OpenAsync(new BeerFilter { Name = query });
        _api.Requests[^1].Answer.SetResult(Beers.Range(1, found));
        await search;
    }

    private async Task LoadMoreAsync(int firstId, int found)
    {
        var load = _catalogue.LoadMoreAsync();
        _api.Requests[^1].Answer.SetResult(Beers.Range(firstId, found));
        await load;
    }
}
