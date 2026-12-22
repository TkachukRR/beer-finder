export const PAGE_SIZE = 12;
export const RANDOM_SIZE = 6;

const EMPTY = { query: '', beers: [], page: 1, hasMore: false, isLoadingMore: false };

// What the list shows: random beers, or the result of a search. Knows nothing
// about the page, `onChange` gets every new state.
//
// status: 'loading' | 'ready' | 'error'. An empty query means random beers.
export class Catalogue {
  #api;
  #onChange;
  #state = { ...EMPTY, status: 'loading' };
  #requestNumber = 0;

  constructor(api, onChange) {
    this.#api = api;
    this.#onChange = onChange;
  }

  get state() {
    return this.#state;
  }

  showRandom() {
    return this.#open('');
  }

  search(query) {
    return this.#open(query);
  }

  async loadMore() {
    const { query, page, beers, hasMore, isLoadingMore } = this.#state;
    if (!hasMore || isLoadingMore) return;

    const isCurrent = this.#startRequest();
    this.#update({ isLoadingMore: true });
    try {
      const added = await this.#load(query, page + 1);
      if (!isCurrent()) return;

      const known = new Set(beers.map((beer) => beer.id));
      this.#update({
        beers: [...beers, ...added.filter((beer) => !known.has(beer.id))],
        page: page + 1,
        hasMore: this.#canHaveMore(query, added),
        isLoadingMore: false,
      });
    } catch (error) {
      console.error(error);
      if (isCurrent()) this.#update({ isLoadingMore: false });
    }
  }

  async #open(query) {
    const isCurrent = this.#startRequest();
    this.#update({ ...EMPTY, query, status: 'loading' });
    try {
      const beers = await this.#load(query, 1);
      if (!isCurrent()) return;

      this.#update({ beers, hasMore: this.#canHaveMore(query, beers), status: 'ready' });
    } catch (error) {
      console.error(error);
      if (isCurrent()) this.#update({ status: 'error' });
    }
  }

  #load(query, page) {
    return query ? this.#api.search(query, page, PAGE_SIZE) : this.#api.getRandom(RANDOM_SIZE);
  }

  // A search page that is not full is the last one, random beers do not end.
  #canHaveMore(query, beers) {
    return !query || beers.length === PAGE_SIZE;
  }

  // Answers can come in any order, only the latest request may change the state.
  #startRequest() {
    const number = ++this.#requestNumber;
    return () => number === this.#requestNumber;
  }

  #update(changes) {
    this.#state = { ...this.#state, ...changes };
    this.#onChange(this.#state);
  }
}
