using BeerFinder;
using BeerFinder.Services;
using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using Microsoft.JSInterop;

var builder = WebAssemblyHostBuilder.CreateDefault(args);
builder.RootComponents.Add<App>("#app");

builder.Services.AddScoped(_ => new HttpClient { BaseAddress = new Uri(builder.HostEnvironment.BaseAddress) });
builder.Services.AddScoped(services => (IJSInProcessRuntime)services.GetRequiredService<IJSRuntime>());
builder.Services.AddScoped<IBrowserStorage, BrowserStorage>();
builder.Services.AddScoped<ListStorage>();
builder.Services.AddScoped<IBeerApi, BeerApi>();
builder.Services.AddScoped<Catalogue>();
builder.Services.AddScoped<Favourites>();
builder.Services.AddScoped<Comparison>();
builder.Services.AddScoped<SimilarBeers>();
builder.Services.AddScoped<SearchHistory>();

await builder.Build().RunAsync();
