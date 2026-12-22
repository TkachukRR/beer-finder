using BeerFinder.Models;
using BeerFinder.Services;

namespace BeerFinder.Tests;

public class ComparisonTests
{
    [Fact]
    public void Third_beer_takes_the_place_of_the_second()
    {
        var comparison = new Comparison();

        comparison.Toggle(Beers.Create(1));
        comparison.Toggle(Beers.Create(2));
        comparison.Toggle(Beers.Create(3));

        Assert.Equal([1, 3], comparison.Beers.Select(beer => beer.Id));
    }

    [Fact]
    public void Chosen_beer_can_be_taken_back()
    {
        var comparison = new Comparison();

        comparison.Toggle(Beers.Create(1));
        comparison.Toggle(Beers.Create(1));

        Assert.Empty(comparison.Beers);
    }

    [Fact]
    public async Task Similar_beers_are_the_closest_ones_without_the_beer_itself()
    {
        var api = new FakeBeerApi();
        var beer = new Beer { Id = 1, Name = "Origin", Abv = 5.6, Ibu = 40, Ebc = 20 };

        var search = new SimilarBeers(api).FindAsync(beer);
        api.Requests[0].Answer.SetResult(
        [
            beer,
            beer with { Id = 2, Ibu = 54 },
            beer with { Id = 3, Ebc = null },
            beer with { Id = 4, Abv = 5.7 },
            beer with { Id = 5, Ebc = 21 },
        ]);

        Assert.Equal([5, 4, 2], (await search).Select(item => item.Id));
        Assert.Equal((4.6, 6.6), (api.LastFilter!.Strength.Over, api.LastFilter.Strength.Under));
        Assert.Equal((25, 55), (api.LastFilter.Bitterness.Over, api.LastFilter.Bitterness.Under));
    }

    [Fact]
    public async Task Beer_without_numbers_has_no_similar_beers()
    {
        var api = new FakeBeerApi();

        Assert.Empty(await new SimilarBeers(api).FindAsync(Beers.Create(1)));
        Assert.Empty(api.Requests);
    }
}
