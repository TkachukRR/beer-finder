using BeerFinder.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace BeerFinder.Tests;

public class BeerApiTests
{
    private const string Saved = """
        [
          { "id": 1, "name": "Punk IPA", "abv": 5.6, "ibu": null, "food_pairing": ["Curry"] },
          { "id": 2, "name": "Dead Pony Club" },
          { "id": 3, "name": "Punk Monk" }
        ]
        """;

    [Fact]
    public async Task Search_asks_for_one_page_and_reads_the_beers()
    {
        using var http = new FakeHttp(_ => Task.FromResult(
            """[{ "id": 7, "name": "Punk", "image": "7.png", "first_brewed": "04/2007", "abv": 6, "ibu": 60.5 }]"""));

        var beer = Assert.Single(await CreateApi(http).SearchAsync("punk ipa", 2, 12));

        Assert.Equal(
            "https://punkapi.dev/api/v3/beers?page=2&per_page=12&beer_name=punk%20ipa",
            Assert.Single(http.Requests).AbsoluteUri);
        Assert.Equal((7, "04/2007", 6, 60.5), (beer.Id, beer.FirstBrewed, beer.Abv, beer.Ibu));
        Assert.Empty(beer.FoodPairing);
        Assert.Equal("https://punkapi.dev/api/v3/images/7.png", BeerApi.GetPhotoUrl(beer));
    }

    [Fact]
    public async Task Search_leaves_out_the_characters_of_a_pattern()
    {
        using var http = new FakeHttp(_ => Task.FromResult("[]"));
        var api = CreateApi(http);

        await api.SearchAsync("punk (ipa)*", 1, 12);
        var beers = await api.SearchAsync(".*[]", 1, 12);

        Assert.EndsWith("beer_name=punk%20ipa", Assert.Single(http.Requests).AbsoluteUri, StringComparison.Ordinal);
        Assert.Empty(beers);
    }

    [Fact]
    public async Task Ids_are_asked_for_in_parts_the_service_accepts()
    {
        using var http = new FakeHttp(_ => Task.FromResult("[]"));

        await CreateApi(http).GetByIdsAsync([.. Enumerable.Range(1, 81)]);

        Assert.Equal(2, http.Requests.Count);
        Assert.EndsWith("ids=81", http.Requests[1].Query, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Random_beers_do_not_repeat()
    {
        using var http = new FakeHttp(_ => Task.FromResult("""{ "id": 5, "name": "Same" }"""));

        var beers = await CreateApi(http).GetRandomAsync(3);

        Assert.Equal(3, http.Requests.Count);
        Assert.Single(beers);
    }

    [Theory]
    [InlineData("not json")]
    [InlineData(null)]
    public async Task Saved_catalogue_takes_over_when_the_service_fails(string? answer)
    {
        using var http = new FakeHttp(uri => IsSaved(uri) ? Task.FromResult(Saved)
            : answer is null ? throw new HttpRequestException("Down") : Task.FromResult(answer));
        var api = CreateApi(http);
        var notices = 0;
        api.SavedDataUsed += () => notices++;

        var found = await api.SearchAsync("PUNK", 1, 12);
        var secondPage = await api.SearchAsync("punk", 2, 1);
        var byIds = await api.GetByIdsAsync([2]);
        var random = await api.GetRandomAsync(2);

        Assert.Equal([1, 3], found.Select(beer => beer.Id));
        Assert.Equal([3], secondPage.Select(beer => beer.Id));
        Assert.Equal([2], byIds.Select(beer => beer.Id));
        Assert.InRange(random.Count, 1, 2);
        Assert.Null(BeerApi.GetPhotoUrl(found[0]));
        Assert.Equal(1, notices);
        // One failed try, one load of the file, then no more requests.
        Assert.Equal(2, http.Requests.Count);
    }

    [Fact]
    public async Task Saved_catalogue_is_loaded_again_after_a_failed_load()
    {
        var isOnline = false;
        using var http = new FakeHttp(uri =>
            isOnline && IsSaved(uri) ? Task.FromResult(Saved) : throw new HttpRequestException("Down"));
        var api = CreateApi(http);

        await Assert.ThrowsAsync<HttpRequestException>(() => api.SearchAsync("punk", 1, 12));
        isOnline = true;

        Assert.Equal(2, (await api.SearchAsync("punk", 1, 12)).Count);
    }

    [Fact]
    public async Task Cancelled_request_does_not_switch_to_the_saved_catalogue()
    {
        using var http = new FakeHttp(_ => new TaskCompletionSource<string>().Task);
        using var cancellation = new CancellationTokenSource();

        var search = CreateApi(http).SearchAsync("punk", 1, 12, cancellation.Token);
        await cancellation.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => search);
        Assert.Single(http.Requests);
    }

    private static bool IsSaved(Uri uri) => uri.AbsolutePath == "/data/beers.json";

    private static BeerApi CreateApi(FakeHttp http) => new(http.CreateClient(), NullLogger<BeerApi>.Instance);
}
