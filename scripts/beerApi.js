// Client of PunkAPI v3, https://github.com/alxiw/punkapi
// When the service does not answer, the saved catalogue in data/ takes over
// until the page is reloaded.

const API_URL = 'https://punkapi.dev/api/v3';
const SAVED_BEERS_URL = new URL('../data/beers.json', import.meta.url);
const TIMEOUT_MS = 8000;
// The service refuses a page of fewer than 10 or more than 80 beers.
const MAX_PER_PAGE = 80;
// The service puts the name into a regular expression without escaping it.
const PATTERN_CHARS = /[\\^$.*+?()[\]{}|]/g;

export class BeerApi {
  #fetch;
  #onSavedData;
  #savedBeers = null;

  constructor({ fetch = globalThis.fetch.bind(globalThis), onSavedData = () => {} } = {}) {
    this.#fetch = fetch;
    this.#onSavedData = onSavedData;
  }

  async search(name, page, perPage) {
    const query = name.replace(PATTERN_CHARS, '').trim();
    if (!query) return [];

    return this.#request(
      () => this.#getBeers({ page, per_page: perPage, beer_name: query }),
      (beers) => {
        const matches = beers.filter((beer) =>
          beer.name.toLowerCase().includes(query.toLowerCase()),
        );
        return matches.slice((page - 1) * perPage, page * perPage);
      },
    );
  }

  async getByIds(ids) {
    const wanted = ids.map(Number);

    return this.#request(
      async () => {
        const requests = [];
        for (let i = 0; i < wanted.length; i += MAX_PER_PAGE) {
          const part = wanted.slice(i, i + MAX_PER_PAGE).join(',');
          requests.push(this.#getBeers({ page: 1, per_page: MAX_PER_PAGE, ids: part }));
        }
        return (await Promise.all(requests)).flat();
      },
      (beers) => beers.filter((beer) => wanted.includes(beer.id)),
    );
  }

  // Can return fewer beers than asked for: the service may repeat itself.
  async getRandom(count) {
    return this.#request(
      async () => {
        const beers = await Promise.all(
          Array.from({ length: count }, () => this.#getJson(`${API_URL}/beers/random`)),
        );
        return [...new Map(beers.map((beer) => [beer.id, toBeer(beer)])).values()];
      },
      (beers) => {
        const rest = [...beers];
        return Array.from(
          { length: Math.min(count, rest.length) },
          () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0],
        );
      },
    );
  }

  async #request(fromService, fromSaved) {
    if (!this.#savedBeers) {
      try {
        return await fromService();
      } catch (error) {
        console.warn('PunkAPI is not available, using the saved catalogue.', error);
      }
    }
    return fromSaved(await this.#loadSavedBeers());
  }

  // Requests that fail at the same time share one load of the file.
  #loadSavedBeers() {
    this.#savedBeers ??= this.#getJson(SAVED_BEERS_URL).then(
      (beers) => {
        this.#onSavedData();
        return beers.map(toBeer);
      },
      (error) => {
        this.#savedBeers = null;
        throw error;
      },
    );
    return this.#savedBeers;
  }

  async #getBeers(params) {
    const beers = await this.#getJson(`${API_URL}/beers?${new URLSearchParams(params)}`);
    return beers.map(toBeer);
  }

  async #getJson(url) {
    const response = await this.#fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.json();
  }
}

// The saved catalogue has no texts and no photos.
function toBeer({ image, ...beer }) {
  return {
    tagline: '',
    description: '',
    ...beer,
    image_url: image ? `${API_URL}/images/${image}` : null,
  };
}
