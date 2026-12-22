import { loadList, saveList } from './storage.js';

const KEY = 'searches';
const MAX_LENGTH = 5;

// The latest searches, the newest first.
export class SearchHistory {
  #queries;
  #storage;

  constructor({ storage } = {}) {
    this.#storage = storage;
    this.#queries = loadList(KEY, storage)
      .filter((query) => typeof query === 'string')
      .slice(0, MAX_LENGTH);
  }

  get queries() {
    return [...this.#queries];
  }

  add(query) {
    const added = query.toLowerCase();
    const [latest = ''] = this.#queries;
    // The search runs while the visitor types, so "pun" is only a step to "punk".
    const others = added.startsWith(latest) ? this.#queries.slice(1) : this.#queries;

    this.#queries = [added, ...others.filter((item) => item !== added)].slice(0, MAX_LENGTH);
    saveList(KEY, this.#queries, this.#storage);
  }
}
