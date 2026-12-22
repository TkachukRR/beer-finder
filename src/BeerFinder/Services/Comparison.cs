using BeerFinder.Models;

namespace BeerFinder.Services;

/// <summary>Up to two beers that the visitor compares.</summary>
public sealed class Comparison
{
    public const int Size = 2;

    private readonly List<Beer> _beers = new(Size);

    public event Action? Changed;

    public IReadOnlyList<Beer> Beers => _beers;

    public bool Contains(Beer beer) => _beers.Exists(item => item.Id == beer.Id);

    /// <summary>A third beer takes the place of the second, so one beer can be tried against many.</summary>
    public void Toggle(Beer beer)
    {
        if (_beers.RemoveAll(item => item.Id == beer.Id) == 0)
        {
            if (_beers.Count == Size)
            {
                _beers.RemoveAt(Size - 1);
            }

            _beers.Add(beer);
        }

        Changed?.Invoke();
    }

    public void Clear()
    {
        _beers.Clear();
        Changed?.Invoke();
    }
}
