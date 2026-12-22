using System.Net;
using System.Text;
using BeerFinder.Models;
using BeerFinder.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace BeerFinder.Tests;

/// <summary>Answers every request with the given function and remembers the addresses.</summary>
internal sealed class FakeHttp(Func<Uri, Task<string>> answer) : HttpMessageHandler
{
    public List<Uri> Requests { get; } = [];

    public HttpClient CreateClient() => new(this) { BaseAddress = new Uri("https://site.test/") };

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Requests.Add(request.RequestUri!);
        var json = await answer(request.RequestUri!).WaitAsync(cancellationToken);
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
    }
}

/// <summary>An API whose answers the test gives by hand, in any order.</summary>
internal sealed class FakeBeerApi : IBeerApi
{
    public event Action? SavedDataUsed;

    public BeerFilter? LastFilter { get; private set; }

    public List<(string Request, TaskCompletionSource<IReadOnlyList<Beer>> Answer)> Requests { get; } = [];

    public Task<IReadOnlyList<Beer>> SearchAsync(
        BeerFilter filter, int page, int perPage, CancellationToken cancellationToken = default)
    {
        LastFilter = filter;
        return Add($"{filter.Name} {page}");
    }

    public Task<IReadOnlyList<Beer>> GetByIdsAsync(
        IReadOnlyCollection<int> ids, CancellationToken cancellationToken = default) => Add(string.Join(',', ids));

    public Task<IReadOnlyList<Beer>> GetRandomAsync(int count, CancellationToken cancellationToken = default) =>
        Add("random");

    public void UseSavedData() => SavedDataUsed?.Invoke();

    private Task<IReadOnlyList<Beer>> Add(string request)
    {
        var answer = new TaskCompletionSource<IReadOnlyList<Beer>>();
        Requests.Add((request, answer));
        return answer.Task;
    }
}

internal sealed class FakeStorage : IBrowserStorage
{
    public Dictionary<string, string> Items { get; } = [];

    public Exception? Failure { get; init; }

    public string? Read(string key) => Failure is null ? Items.GetValueOrDefault(key) : throw Failure;

    public void Write(string key, string value) => Items[key] = Failure is null ? value : throw Failure;

    public ListStorage CreateListStorage() => new(this, NullLogger<ListStorage>.Instance);
}

internal static class Beers
{
    public static Beer Create(int id, string? name = null) => new() { Id = id, Name = name ?? $"Beer {id}" };

    public static IReadOnlyList<Beer> Range(int start, int count) =>
        [.. Enumerable.Range(start, count).Select(id => Create(id))];
}
