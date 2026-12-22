using System.Text.Json;
using System.Text.Json.Serialization;
using BeerFinder.Models;

namespace BeerFinder.Services;

/// <summary>JSON code made at build time, so the published app can be trimmed safely.</summary>
[JsonSourceGenerationOptions(
    JsonSerializerDefaults.Web,
    // The first version of the app saved the ids of favourites as strings.
    NumberHandling = JsonNumberHandling.AllowReadingFromString)]
[JsonSerializable(typeof(List<Beer>))]
[JsonSerializable(typeof(List<int>))]
[JsonSerializable(typeof(List<string>))]
internal sealed partial class AppJsonContext : JsonSerializerContext;
