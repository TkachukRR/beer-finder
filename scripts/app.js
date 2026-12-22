import { Catalogue } from './catalogue.js';
import { openDialog } from './dialog.js';
import {
  beerCard,
  beerDetails,
  favouriteLabel,
  favouritesList,
  historyItem,
  message,
} from './templates.js';

const MIN_QUERY_LENGTH = 3;
const TYPING_PAUSE_MS = 300;
const LOAD_ERROR = 'Could not load the beers. Check the connection and try again.';
const NO_FAVOURITES = 'No favourites yet. Add a beer you like and it will wait for you here.';

const find = (name) => document.querySelector(`[data-${name}]`);

// Connects the page with the state: turns clicks into calls and states into markup.
export class App {
  #api;
  #favourites;
  #history;
  #catalogue;
  #shownBeers = [];
  #typingTimer;

  #form = find('search-form');
  #input = this.#form.elements.search;
  #hint = find('hint');
  #title = find('title');
  #list = find('beers');
  #message = find('message');
  #moreButton = find('load-more');

  constructor({ api, favourites, history }) {
    this.#api = api;
    this.#favourites = favourites;
    this.#history = history;
    this.#catalogue = new Catalogue(api, (state) => this.#renderCatalogue(state));
  }

  start() {
    this.#listen();
    this.renderFavourites();
    this.#renderHistory();
    return this.#catalogue.showRandom();
  }

  renderFavourites() {
    find('favourites-count').textContent = this.#favourites.ids.length;

    for (const button of document.querySelectorAll('[data-toggle-favourite]')) {
      const isFavourite = this.#favourites.has(Number(button.dataset.toggleFavourite));
      button.dataset.active = isFavourite;
      button.querySelector('[data-label]').textContent = favouriteLabel(isFavourite);
    }
  }

  showNotice(text) {
    find('notice').textContent = text;
  }

  #listen() {
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.#searchFromInput({ isSubmitted: true });
    });
    this.#input.addEventListener('input', () => {
      clearTimeout(this.#typingTimer);
      this.#typingTimer = setTimeout(() => this.#searchFromInput(), TYPING_PAUSE_MS);
    });
    this.#moreButton.addEventListener('click', () => this.#catalogue.loadMore());

    document.addEventListener('click', ({ target }) => {
      const { dataset } = target.closest('button') ?? {};
      if (!dataset) return;

      if ('openFavourites' in dataset) this.#openFavourites();
      if (dataset.openBeer) this.#openBeer(Number(dataset.openBeer));
      if (dataset.toggleFavourite) this.#favourites.toggle(Number(dataset.toggleFavourite));
      if (dataset.query) {
        this.#input.value = dataset.query;
        this.#searchFromInput({ isSubmitted: true });
      }
    });

    // An error of an image does not bubble, so it is caught on the way down.
    document.addEventListener(
      'error',
      ({ target }) => {
        const { fallback } = target.dataset ?? {};
        if (!fallback) return;
        delete target.dataset.fallback;
        target.src = fallback;
      },
      true,
    );

    new IntersectionObserver(([header]) => {
      find('to-top').hidden = header.isIntersecting;
    }).observe(document.querySelector('.header'));
  }

  async #searchFromInput({ isSubmitted = false } = {}) {
    clearTimeout(this.#typingTimer);
    const query = this.#input.value.trim();
    const isShort = query.length < MIN_QUERY_LENGTH;

    // Somebody who is still typing does not need the reminder yet.
    this.#hint.textContent =
      isShort && isSubmitted ? `Type at least ${MIN_QUERY_LENGTH} letters.` : '';

    if (!query && this.#catalogue.state.query) return this.#catalogue.showRandom();
    if (isShort) return;
    // Enter right after the search has already started by itself.
    if (query === this.#catalogue.state.query && this.#catalogue.state.status !== 'error') return;

    await this.#catalogue.search(query);

    const { state } = this.#catalogue;
    if (state.query === query && state.beers.length) {
      this.#history.add(query);
      this.#renderHistory();
    }
  }

  #renderHistory() {
    const { queries } = this.#history;
    find('history').hidden = queries.length === 0;
    find('history-list').innerHTML = queries.map(historyItem).join('');
  }

  #renderCatalogue({ query, beers, hasMore, isLoadingMore, status }) {
    this.#list.setAttribute('aria-busy', status === 'loading' || isLoadingMore);
    this.#moreButton.disabled = status === 'loading' || isLoadingMore;
    // The previous beers stay until the answer comes, so the page does not jump.
    if (status === 'loading') return;

    this.#title.textContent = query ? `Results for “${query}”` : 'Fresh from the tap';
    this.#renderBeers(beers);
    this.#message.textContent = this.#getMessage(status, beers);
    this.#moreButton.hidden = !hasMore;
  }

  #getMessage(status, beers) {
    if (status === 'error') return LOAD_ERROR;
    return beers.length ? '' : 'No beer found. Try a shorter name.';
  }

  // Beers that are already on the page stay as they are, new ones are added.
  #renderBeers(beers) {
    const isContinued = this.#shownBeers.every((beer, index) => beer === beers[index]);
    if (!isContinued) this.#list.replaceChildren();

    const added = isContinued ? beers.slice(this.#shownBeers.length) : beers;
    this.#list.insertAdjacentHTML(
      'beforeend',
      added.map((beer) => beerCard(beer, this.#favourites.has(beer.id))).join(''),
    );
    this.#shownBeers = beers;
  }

  #openBeer(id) {
    const beer = this.#shownBeers.find((item) => item.id === id);
    openDialog(beer.name).setContent(beerDetails(beer, this.#favourites.has(id)));
  }

  async #openFavourites() {
    const { element, setContent } = openDialog('Favourites');
    let beers = [];

    const render = () => {
      setContent(beers.length ? favouritesList(beers) : message(NO_FAVOURITES));
    };

    try {
      if (this.#favourites.ids.length) beers = await this.#api.getByIds(this.#favourites.ids);
      render();
    } catch (error) {
      console.error(error);
      setContent(message(LOAD_ERROR));
      return;
    }

    element.addEventListener('click', ({ target }) => {
      const id = Number(target.closest('[data-remove-favourite]')?.dataset.removeFavourite);
      if (!id) return;

      this.#favourites.toggle(id);
      beers = beers.filter((beer) => beer.id !== id);
      render();
      // The pressed button is gone, the focus must not leave the dialog.
      element.querySelector('[data-close]').focus();
    });
  }
}
