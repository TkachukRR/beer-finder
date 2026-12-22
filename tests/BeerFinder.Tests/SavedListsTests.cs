using BeerFinder.Services;
using Microsoft.JSInterop;

namespace BeerFinder.Tests;

public class SavedListsTests
{
    private readonly FakeStorage _storage = new();

    [Fact]
    public void Favourites_are_added_removed_and_saved()
    {
        var favourites = new Favourites(_storage.CreateListStorage());
        var changes = 0;
        favourites.Changed += () => changes++;

        favourites.Toggle(4);
        favourites.Toggle(9);
        favourites.Toggle(4);

        Assert.Equal([9], favourites.Ids);
        Assert.True(favourites.Contains(9));
        Assert.Equal("[9]", _storage.Items["favoriteIDs"]);
        Assert.Equal(3, changes);
    }

    [Fact]
    public void Favourites_of_the_first_version_are_read()
    {
        _storage.Items["favoriteIDs"] = """["4", 9, "9"]""";

        Assert.Equal([4, 9], new Favourites(_storage.CreateListStorage()).Ids);
    }

    [Theory]
    [InlineData("{broken")]
    [InlineData("null")]
    [InlineData("""{ "a": 1 }""")]
    public void Unexpected_content_gives_an_empty_list(string content)
    {
        _storage.Items["favoriteIDs"] = content;
        _storage.Items["searches"] = content;

        Assert.Empty(new Favourites(_storage.CreateListStorage()).Ids);
        Assert.Empty(new SearchHistory(_storage.CreateListStorage()).Queries);
    }

    [Fact]
    public void Blocked_storage_does_not_stop_the_app()
    {
        var blocked = new FakeStorage { Failure = new JSException("Access is denied") };
        var favourites = new Favourites(blocked.CreateListStorage());

        favourites.Toggle(4);

        Assert.Equal([4], favourites.Ids);
    }

    [Fact]
    public void History_keeps_the_five_latest_searches()
    {
        Assert.Equal(["six", "five", "four", "three", "two"], Search("one", "two", "three", "four", "five", "six"));
    }

    [Fact]
    public void Repeated_search_moves_to_the_front()
    {
        Assert.Equal(["stout", "lager"], Search("Stout", "lager", "STOUT"));
    }

    [Fact]
    public void Longer_version_replaces_the_search_it_continues()
    {
        Assert.Equal(["punk", "lager"], Search("lager", "pun", "punk"));
    }

    private IReadOnlyList<string> Search(params string[] queries)
    {
        var history = new SearchHistory(_storage.CreateListStorage());
        foreach (var query in queries)
        {
            history.Add(query);
        }

        // What the next visit sees.
        return new SearchHistory(_storage.CreateListStorage()).Queries;
    }
}
