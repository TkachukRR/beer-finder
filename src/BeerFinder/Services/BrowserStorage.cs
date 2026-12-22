using Microsoft.JSInterop;

namespace BeerFinder.Services;

public interface IBrowserStorage
{
    string? Read(string key);

    void Write(string key, string value);
}

/// <summary>localStorage of the browser.</summary>
public sealed class BrowserStorage(IJSInProcessRuntime js) : IBrowserStorage
{
    public string? Read(string key) => js.Invoke<string?>("localStorage.getItem", key);

    public void Write(string key, string value) => js.InvokeVoid("localStorage.setItem", key, value);
}
