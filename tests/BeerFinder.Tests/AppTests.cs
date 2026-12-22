using BeerFinder.Models;
using BeerFinder.Services;
using Bunit;
using Microsoft.Extensions.DependencyInjection;

namespace BeerFinder.Tests;

public class AppTests : BunitContext
{
    private readonly FakeBeerApi _api = new();
    private readonly FakeStorage _storage = new();

    public AppTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        Services.AddSingleton<IBeerApi>(_api);
        Services.AddSingleton<IBrowserStorage>(_storage);
        Services.AddScoped<ListStorage>();
        Services.AddScoped<Catalogue>();
        Services.AddScoped<Favourites>();
        Services.AddScoped<Comparison>();
        Services.AddScoped<SimilarBeers>();
        Services.AddScoped<SearchHistory>();
    }

    [Fact]
    public void Start_shows_random_beers()
    {
        var app = Render<App>();
        Assert.Equal("Pouring…", app.Find(".main__message").TextContent.Trim());

        Answer(app, Beers.Create(1, "Punk IPA"));

        Assert.Equal("Fresh from the tap", app.Find(".main__title").TextContent);
        Assert.Equal("Punk IPA", app.Find(".beer__name").TextContent.Trim());
    }

    [Fact]
    public void Missing_facts_are_left_out()
    {
        var app = Start(Beers.Create(1) with { Abv = 5.6 });

        Assert.Equal("ABV", Assert.Single(app.FindAll(".beer dt")).TextContent);
        Assert.Equal("5.6%", app.Find(".beer dd").TextContent);
    }

    [Fact]
    public void Broken_photo_is_replaced()
    {
        var app = Start(Beers.Create(1) with { Image = "1.png" });
        Assert.EndsWith("/images/1.png", app.Find(".beer img").GetAttribute("src"), StringComparison.Ordinal);

        app.Find(".beer img").TriggerEvent("onerror", new Microsoft.AspNetCore.Components.Web.ErrorEventArgs());

        Assert.Equal("images/bottle.webp", app.Find(".beer img").GetAttribute("src"));
    }

    [Fact]
    public void Search_starts_after_a_pause_in_typing()
    {
        var app = Start();

        app.Find("#search").Input("pun");
        app.Find("#search").Input("punk");
        app.WaitForState(() => _api.Requests.Count > 1);
        Answer(app, Beers.Create(1, "Punk IPA"));

        Assert.Equal(["random", "punk 1"], _api.Requests.Select(item => item.Request));
        Assert.Equal("Results for “punk”", app.Find(".main__title").TextContent);
        Assert.Equal("punk", app.WaitForElement(".history .chip").TextContent);
    }

    [Fact]
    public void Short_name_gets_a_hint_and_no_request()
    {
        var app = Start();

        app.Find("#search").Input("pu");
        app.Find("form").Submit();

        Assert.Equal("Type at least 3 letters.", app.Find("#search-hint").TextContent);
        Assert.Single(_api.Requests);
    }

    [Fact]
    public void Search_without_a_result_is_not_remembered()
    {
        var app = Start();

        Search(app, "zzz");
        Answer(app);

        Assert.Equal("No beer found. Try a shorter name or other filters.", app.Find(".main__message").TextContent.Trim());
        Assert.Empty(app.FindAll(".history"));
    }

    [Fact]
    public void Filters_join_the_search_and_can_be_cleared()
    {
        var app = Start();

        app.FindAll(".filters select")[0].Change("3");
        Answer(app, Beers.Create(1));
        Assert.Equal("Beers that fit", app.Find(".main__title").TextContent);

        Search(app, "punk");
        Answer(app, Beers.Create(1));
        var catalogue = Services.GetRequiredService<Catalogue>();
        Assert.Equal(new BeerFilter { Name = "punk", Strength = ValueRange.Strengths[3] }, catalogue.ShownFilter);

        app.Find(".filters button").Click();
        Answer(app, Beers.Create(1));
        Assert.Equal(new BeerFilter { Name = "punk" }, catalogue.ShownFilter);
        Assert.Empty(app.FindAll(".filters button"));
    }

    [Fact]
    public void Recent_search_runs_again_and_its_text_is_not_markup()
    {
        _storage.Items["searches"] = """["<img src=x onerror=alert(1)>"]""";
        var app = Start();

        Assert.Empty(app.FindAll(".history img"));
        app.Find(".history .chip").Click();

        Assert.Equal("<img src=x onerror=alert(1)>", app.Find("#search").GetAttribute("value"));
        Assert.Equal(2, _api.Requests.Count);
    }

    [Fact]
    public void Failed_search_can_be_repeated()
    {
        var app = Start();

        Search(app, "punk");
        _api.Requests[^1].Answer.SetException(new HttpRequestException("Down"));
        app.WaitForAssertion(() => Assert.StartsWith(
            "Could not load", app.Find(".main__message").TextContent.Trim(), StringComparison.Ordinal));
        app.Find("form").Submit();

        Assert.Equal(["punk 1", "punk 1"], _api.Requests.Skip(1).Select(item => item.Request));
    }

    [Fact]
    public void Saved_data_is_announced()
    {
        var app = Start();
        Assert.Empty(app.Find(".notice").TextContent.Trim());

        app.InvokeAsync(_api.UseSavedData);

        Assert.StartsWith("The beer service is not available.", app.Find(".notice").TextContent.Trim(), StringComparison.Ordinal);
    }

    [Fact]
    public void Details_open_and_close()
    {
        var app = Start(Beers.Create(1, "Punk IPA") with { FoodPairing = ["Curry"] });

        app.Find(".beer__name button").Click();
        Assert.Equal("Punk IPA", app.Find(".dialog__title").TextContent);
        Assert.Equal("Curry", app.Find(".details__food li").TextContent);

        app.Find("dialog").TriggerEvent("onclose", EventArgs.Empty);
        Assert.Empty(app.FindAll("dialog"));
    }

    [Fact]
    public void Favourite_is_added_listed_and_removed()
    {
        var beer = Beers.Create(4, "Stout");
        var app = Start(beer);

        app.Find(".button--favourite").Click();
        Assert.Equal("1", app.Find(".header__count").TextContent);

        app.Find(".header__favourites").Click();
        Assert.Equal("4", _api.Requests[^1].Request);
        Answer(app, beer);
        app.WaitForElement(".favourites__item button").Click();

        Assert.Equal("0", app.Find(".header__count").TextContent);
        Assert.StartsWith("No favourites yet.", app.Find(".dialog p").TextContent, StringComparison.Ordinal);
        Assert.Contains("Add to favourites", app.Find(".button--favourite").TextContent, StringComparison.Ordinal);
    }

    [Fact]
    public void Similar_beer_opens_in_the_same_dialog()
    {
        var app = Start(Beers.Create(1, "Origin") with { Abv = 5 });
        app.Find(".beer__name button").Click();
        Answer(app, Beers.Create(2, "Neighbour") with { Abv = 5.1 });

        Assert.Equal("Neighbour, 5.1%", app.WaitForElement(".similar .chip").TextContent.Trim());
        app.Find(".similar .chip").Click();

        Assert.Equal("Neighbour", app.Find(".dialog__title").TextContent);
        Assert.Single(app.FindAll("dialog"));
    }

    [Fact]
    public void Two_beers_are_compared_on_a_chart()
    {
        var app = Start(
            Beers.Create(1, "Light") with { Abv = 4, Ibu = 30 },
            Beers.Create(2, "Strong") with { Abv = 8 });

        app.FindAll(".beer__actions .button--quiet:not(.button--favourite)")[0].Click();
        Assert.Contains("choose one more", app.Find(".compare-bar").TextContent, StringComparison.Ordinal);
        app.FindAll(".beer__actions .button--quiet:not(.button--favourite)")[1].Click();
        app.Find(".compare-bar .button").Click();

        Assert.Equal(
            ["4% ABV", "8% ABV", "30 IBU", "no data", "no data", "no data"],
            app.FindAll(".measure__value").Select(value => value.TextContent));
        Assert.Equal(
            ["--share: 0.5", "--share: 1", "--share: 1", "--share: 0", "--share: 0", "--share: 0"],
            app.FindAll(".measure__bar").Select(bar => bar.GetAttribute("style")));
    }

    private IRenderedComponent<App> Start(params Beer[] beers)
    {
        var app = Render<App>();
        Answer(app, beers);
        return app;
    }

    private static void Search(IRenderedComponent<App> app, string name)
    {
        app.Find("#search").Input(name);
        app.Find("form").Submit();
    }

    /// <summary>Answers the latest request.</summary>
    private void Answer(IRenderedComponent<App> app, params Beer[] beers)
    {
        app.InvokeAsync(() => _api.Requests[^1].Answer.SetResult(beers));
        app.WaitForState(() => app.Find(".beers").GetAttribute("aria-busy") == "false");
    }
}
