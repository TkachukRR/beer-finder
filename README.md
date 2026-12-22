# Beer Finder

Search 415 BrewDog beers, filter them by strength, bitterness and food, keep favourites and compare two beers on a chart.

**[Open the demo](https://tkachukrr.github.io/beer-finder/)**

![Search results for "ipa" with filters and two beers chosen for comparison](docs/search.webp)

Built with Blazor WebAssembly on .NET 10, own components and CSS, xUnit and bUnit. Hosted on GitHub Pages, without a server.

## The story

This began in 2023 as one of my first JavaScript projects. In 2026 I modernised it in the same repository, one step at a time: checks in CI, a new API, bug fixes, a full JavaScript refactoring, and then the move to Blazor. The history shows every step, and the [last JavaScript version](https://github.com/TkachukRR/beer-finder/tree/c5d23662ca8f8f9d80342d5cc9422f3456bd243f) does the same as the first Blazor one, so the two can be compared.

## Features

- Search by name while typing, with the five latest searches at hand
- Filters by strength, bitterness and food that work together with the search
- Details with similar beers, ranked by strength, bitterness and colour
- Comparison of two beers

  <img src="docs/comparison.png" alt="Chart that compares the strength, bitterness and colour of two beers" width="540">

- Favourites and searches stay in the browser between visits
- Works from 320 px wide, with a keyboard, and passes automatic WCAG 2.2 AA checks

## Problems and solutions

**The old API disappeared.** The project used PunkAPI v2, which is offline. A community version, [PunkAPI v3](https://github.com/alxiw/punkapi), took its place. It is run by one person, so the app must not depend on it: if there is no answer in 8 seconds, a saved catalogue takes over and the visitor sees a notice. The catalogue holds only facts such as names and numbers, because I found no clear license for the descriptions and photos.

**Late answers replaced newer ones.** The search runs while the visitor types, so an answer for "pun" can come after the one for "punk". `Catalogue` cancels the previous request, and only the latest one may change the state.

**The first search broke paging.** The page number was not reset, so a new search could start from page 3. Now there is one method that opens a list, and it always starts from the first page.

**A search could run as code.** Recent searches were inserted into the page as HTML. Razor encodes text by default, and a test keeps it this way.

**The service treats the name as a pattern.** It puts the text into a regular expression without escaping, so a bracket caused an error. The app removes such characters before the request.

**Dialogs are easy to get wrong.** The old one left the page locked and kept listening for Escape. The native `<dialog>` handles focus, Escape and the background. It needs two lines of JavaScript, the only ones in the project.

**Blazor WebAssembly starts slowly.** The browser first downloads .NET, about 2.5 MB. The header is plain HTML that keeps the place of everything else, so the page appears at once and does not jump. Lighthouse still gives about 55 for performance on a simulated phone. For a site that lives from its first visit I would choose another tool; here the goal was one language and tested C# from the state to the interface.

## Structure

```
src/BeerFinder/
  Models/       Beer, BeerFilter, ValueRange
  Services/     BeerApi (service or saved catalogue), Catalogue (list and paging),
                Favourites, SearchHistory, Comparison, SimilarBeers
  Components/   small components with scoped CSS
  App.razor     the page
tests/BeerFinder.Tests/   services with xUnit, the interface with bUnit
```

## Run it

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0).

```bash
dotnet run --project src/BeerFinder   # http://localhost:5057
dotnet test
```

## Workflow

- Pull requests go to `dev`. A short check runs a secret scan, a build where warnings are errors, formatting and tests.
- A release is a pull request from `dev` to `master`. Lighthouse and pa11y (WCAG 2.2 AA) run only there.
- `master` is deployed to GitHub Pages.

## Credits

Data and photos: [PunkAPI v3](https://github.com/alxiw/punkapi), based on BrewDog's DIY Dog. This project is not connected with BrewDog. Font: Bebas Neue, [OFL](src/BeerFinder/wwwroot/fonts/OFL.txt). Code: [MIT](LICENSE).
