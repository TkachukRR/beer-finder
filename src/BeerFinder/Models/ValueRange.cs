namespace BeerFinder.Models;

/// <summary>Both limits are exclusive, because the service compares with "greater" and "less".</summary>
public sealed record ValueRange(string Label, double? Over = null, double? Under = null)
{
    public static readonly ValueRange Any = new("Any");

    public static readonly IReadOnlyList<ValueRange> Strengths =
    [
        Any,
        new("Under 5%", Under: 5),
        new("5 to 7%", Over: 4.99, Under: 7.01),
        new("Over 7%", Over: 7),
    ];

    public static readonly IReadOnlyList<ValueRange> Bitternesses =
    [
        Any,
        new("Under 30 IBU", Under: 30),
        new("30 to 60 IBU", Over: 29.99, Under: 60.01),
        new("Over 60 IBU", Over: 60),
    ];

    /// <summary>A beer without the value fits only when there are no limits.</summary>
    public bool Contains(double? value) =>
        (Over is null || value > Over) && (Under is null || value < Under);
}
