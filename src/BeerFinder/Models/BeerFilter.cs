namespace BeerFinder.Models;

/// <summary>What the visitor looks for. An empty filter means random beers.</summary>
public sealed record BeerFilter
{
    public static readonly BeerFilter Empty = new();

    public string Name { get; init; } = "";

    public ValueRange Strength { get; init; } = ValueRange.Any;

    public ValueRange Bitterness { get; init; } = ValueRange.Any;

    /// <summary>A word from the food pairing.</summary>
    public string Food { get; init; } = "";

    public bool IsEmpty => this == Empty;
}
