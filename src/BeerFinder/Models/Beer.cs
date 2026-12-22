using System.Text.Json.Serialization;

namespace BeerFinder.Models;

/// <summary>A beer as PunkAPI v3 describes it. The saved catalogue has no texts and no photos.</summary>
public sealed record Beer
{
    public required int Id { get; init; }

    public required string Name { get; init; }

    public string? Tagline { get; init; }

    [JsonPropertyName("first_brewed")]
    public string? FirstBrewed { get; init; }

    public string? Description { get; init; }

    /// <summary>File name of the photo.</summary>
    public string? Image { get; init; }

    /// <summary>Alcohol by volume, in percent.</summary>
    public double? Abv { get; init; }

    /// <summary>Bitterness.</summary>
    public double? Ibu { get; init; }

    /// <summary>Colour.</summary>
    public double? Ebc { get; init; }

    [JsonPropertyName("food_pairing")]
    public IReadOnlyList<string> FoodPairing { get; init => field = value ?? []; } = [];
}
