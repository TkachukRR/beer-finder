import { loadList, saveList } from './storage.js';

const KEY = 'favoriteIDs';

export class Favourites {
  #ids;
  #storage;
  #onChange;

  constructor({ storage, onChange = () => {} } = {}) {
    this.#storage = storage;
    this.#onChange = onChange;
    // The first version of the app kept the ids as strings.
    this.#ids = new Set(loadList(KEY, storage).map(Number).filter(Number.isInteger));
  }

  get ids() {
    return [...this.#ids];
  }

  has(id) {
    return this.#ids.has(id);
  }

  toggle(id) {
    if (!this.#ids.delete(id)) this.#ids.add(id);
    saveList(KEY, this.ids, this.#storage);
    this.#onChange();
  }
}
