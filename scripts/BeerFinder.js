import {
  APP_NAME,
  HEADER_BTN_FAVOURITES,
  SEARCH_FORM_ICON,
  SEARCH_FORM_PLACEHOLDER,
  SEARCH_VALID_LENGTH,
  SAVED_DATA_MSG,
  ERROR_MSG,
  LOAD_ERROR_MSG,
  NAVI_BTN_NEXT_NAME,
  PRODUCT_PER_PAGE,
  PRODUCT_PER_RANDOM,
  NAVI_BTN_TOP_NAME,
  SEARCHES_LENGTH,
  FOOTER_SLOGAN,
} from './constants.js';
import { BeerApi } from './beerApi.js';
import { escapeHtml } from './html.js';
import { Modal } from './Modal.js';
import { getLocalStorage, setLocalStorage } from './localStorage.js';

export class BeerFinder {
  #appTag;
  #api = new BeerApi({ onSavedData: () => this.showSavedDataNotice() });
  #lastSearches = [];
  #pageNumber = 1;
  #query = '';
  #searchNumber = 0;
  #favoriteIDs = [];

  constructor(tagID) {
    this.#appTag = document.querySelector(tagID);
    const isLocalStorageContainsSearches = getLocalStorage('searches');
    const isLocalStorageContainsFavoriteIDs = getLocalStorage('favoriteIDs');
    const setFromLocalStorageSearches = () => this.setLastSearches(getLocalStorage('searches'));
    const setFromLocalStorageFavouriteIDs = () =>
      this.setFavouriteIDs(getLocalStorage('favoriteIDs'));
    const debouncedSetNaviTopBtnVisibility = this.debounce(
      this.controlNaviTopBtnVisibility.bind(this),
      100,
    );

    if (isLocalStorageContainsSearches) {
      setFromLocalStorageSearches();
    }

    if (isLocalStorageContainsFavoriteIDs) {
      setFromLocalStorageFavouriteIDs();
    }

    this.renderApp();
    this.addHeaderListeners();

    this.#api
      .getRandom(PRODUCT_PER_RANDOM)
      .then((products) => {
        this.rerenderMainInnerMarkup(products, 'Random products:');

        this.controlNaviTopBtnVisibility();
      })
      .catch((error) => this.showLoadError(error));

    this.addMainListeners();

    const tagMain = this.#appTag.querySelector('.main');

    tagMain.addEventListener('scroll', debouncedSetNaviTopBtnVisibility);
  }

  renderApp() {
    const headerMarkup = this.makeHeaderMarkup();
    const mainMarkup = this.makeMainMarkup();
    const footerMarkup = this.makeFooterMarkup();

    this.#appTag.insertAdjacentHTML('beforeend', headerMarkup);
    this.#appTag.insertAdjacentHTML('beforeend', mainMarkup);
    this.#appTag.insertAdjacentHTML('beforeend', footerMarkup);
  }

  rerenderMainInnerMarkup(products, productsTitle) {
    const mainTag = this.#appTag.querySelector('.main');
    const productItemsMarkup = this.makeProductItemMarkup(products);
    const innerMarkup = this.makeProductsMarkup(productItemsMarkup, productsTitle);
    mainTag.innerHTML = innerMarkup;

    if (!products.length) return;

    const navigation = this.makeNavigationMarkup();

    mainTag.insertAdjacentHTML('beforeend', navigation);
  }

  rerenderSearchList() {
    const searchList = this.#appTag.querySelector('.searches');
    const searchesLength = this.getLastSearches().length;
    const searches = this.getLastSearches();
    const isLengthMoreThanConst = searchesLength > SEARCHES_LENGTH;

    if (isLengthMoreThanConst) {
      const slicedSearches = this.getLastSearches().slice(
        searchesLength - SEARCHES_LENGTH,
        searchesLength,
      );

      searchList.innerHTML = this.makeLastSearchesItemsMarkup(slicedSearches);
      return;
    }

    searchList.innerHTML = this.makeLastSearchesItemsMarkup(searches);
  }

  addHeaderListeners() {
    const searchForm = this.#appTag.querySelector('.search');
    const onInputChangeDebounced = this.debounce(this.onInputChange, 250);
    const lastSearches = this.#appTag.querySelector('.searches');
    const favouritesBtn = this.#appTag.querySelector('.button__favourites');

    searchForm.addEventListener('input', onInputChangeDebounced.bind(this));
    searchForm.addEventListener('submit', this.onSearchSubmit.bind(this));
    lastSearches.addEventListener('click', this.onLastSearchesButton.bind(this));
    // An error of an image does not bubble, so it is caught on the way down.
    this.#appTag.addEventListener('error', this.onImageError, true);
    favouritesBtn.addEventListener('click', this.onFavouritesBtn.bind(this));
  }

  addMainListeners() {
    const mainTag = this.#appTag.querySelector('.main');

    mainTag.addEventListener('click', this.onNaviNextBtn.bind(this));
    mainTag.addEventListener('click', this.onNaviTopBtn.bind(this));
    mainTag.addEventListener('click', this.onAddOrRemoveToFavouritesBtn.bind(this));
    mainTag.addEventListener('click', this.onProductsItem.bind(this));
  }

  makeHeaderMarkup() {
    return `
    <header class="header">
      ${this.makeHeaderTitleMarkup()}
      <div class="container">
        ${this.makeSearchFormMarkup()}
        ${this.makeFavouritesButtonMarkup(HEADER_BTN_FAVOURITES)}
      </div>
    </header>
    `;
  }

  makeHeaderTitleMarkup() {
    return `<h1 class="header__title">${APP_NAME.toUpperCase()}</h1>`;
  }

  makeFavouritesButtonMarkup(btnName) {
    return `
      <button type="button" class="btn button__favourites">
        ${btnName}
        <span class="quantity">${this.getFavouriteIDsQuantity()}</span>
      </button>`;
  }

  makeSearchFormMarkup() {
    const searchesMarkup = this.makeLastSearchesItemsMarkup(this.getLastSearches());
    return `
    <div>
     <form class="search">
        <label class="search__label">
            <input type="text" name="search" class="search__input" placeholder="${SEARCH_FORM_PLACEHOLDER}"/>
        </label>
        <button type="submit" class="search__button" >${SEARCH_FORM_ICON}</button>
      </form>
      <ul class="searches">
          ${searchesMarkup}
      </ul>
    </div>
    `;
  }

  makeLastSearchesItemsMarkup(lastSearches) {
    return lastSearches
      .map(
        (item) => `
      <li class="searches__item">
        <button type="button" class="btn searches__button">${escapeHtml(item)}</button>
      </li>`,
      )
      .join('');
  }

  makeMainMarkup(innerMarkup = this.makeProductsMarkup()) {
    return `
    <main class="main">

      ${innerMarkup}
    </main>`;
  }

  makeProductsMarkup(productItemsMarkup, productsTitle = '') {
    if (!productItemsMarkup) {
      return `<p class="error__products">${ERROR_MSG}</p>`;
    }

    return `
    <div class="container">
      <h2 class="products__title">${productsTitle.length ? productsTitle : 'Searching result:'}</h2>
      <ul class="product__list">
        ${productItemsMarkup}
      </ul>
    </div>`;
  }

  makeProductItemMarkup(products) {
    const hasImageUrl = (prod) => prod.image_url === null;

    return products
      .map(
        (prod) => `
      <li class="product__item">
        <img class="product__image" src="${
          hasImageUrl(prod) ? './images/bottle.png' : prod.image_url
        } " alt="" width="50px"/>
        <div class="product__content">
          <h3 class="product__title">
            ${escapeHtml(prod.name)}
            ${prod.tagline && `- <span class="product__tagline">${escapeHtml(prod.tagline)}</span>`}
          </h3>
          <p class="product__brewed">First brewed: ${escapeHtml(prod.first_brewed)}</p>
          <p class="product__desc">${escapeHtml(prod.description)}</p>
          ${this.makeAddOrRemoveBtn(prod.id)}
        </div>
      </li>`,
      )
      .join('');
  }

  makeAddOrRemoveBtn(id) {
    return `<button type="button" class="btn ${
      this.isFavouritesIncludesProduct(id) ? 'product__button--red' : 'product__button'
    }" data-id='${id}'>
    ${this.isFavouritesIncludesProduct(id) ? 'Remove' : 'Add'}
    </button>`;
  }

  makeNavigationMarkup() {
    return `
    <div class="container">
      <nav class="navigation">
        <button type="button" class="btn navigation__next">${NAVI_BTN_NEXT_NAME}</button>
        <button type="button" class="btn navigation__top">${NAVI_BTN_TOP_NAME}</button>
      </nav>
    </div>`;
  }

  makeProductCardMarkup(prod) {
    return `
    <div class="card">
      <h2 class="card__title">Product Information:</h2>
      <div class="sproduct">
        <img class="sproduct__image" src="${
          prod.image_url === null ? './images/bottle.png' : prod.image_url
        } " alt="" width="50px"/>
        <div class="sproduct__content">
          <h3 class="sproduct__title">
            ${escapeHtml(prod.name)}
            ${prod.tagline && `- <span class="sproduct__tagline">${escapeHtml(prod.tagline)}</span>`}
          </h3>
          <p class="sproduct__brewed">First brewed: ${escapeHtml(prod.first_brewed)}</p>
          <p class="sproduct__abv">Alcohol by volume: ${prod.abv}%</p>
          <div class="sproduct__pairing">
            <p>Food pairing:</p> 
            <ul>
            ${prod.food_pairing.map((elem) => `<li>${escapeHtml(elem)}</li>`).join('')}
            </ul>
          </div>
          <p class="sproduct__desc">${escapeHtml(prod.description)}</p>
          ${this.makeAddOrRemoveBtn(prod.id)}
        </div>
      </div>
      </div>
    `;
  }

  makeFavouritesMarkup(array) {
    const items = array
      .map(
        (elem) => `<li class="favourites__item">
      <h3 class="favourites__name">${escapeHtml(elem.name)}</h3>
      ${this.makeAddOrRemoveBtn(elem.id)}
      </li>`,
      )
      .join('');
    return `
    <h2 class="favourites__title">favourites</h2>
    <ul class="favourites__list">${items}</ul>`;
  }

  makeFooterMarkup() {
    return `<footer class="footer">
      <h2 class="footer__slogan">${FOOTER_SLOGAN}</h2>
    </footer>
    `;
  }

  onInputChange() {
    this.searchFromInput();
  }

  onSearchSubmit(event) {
    event.preventDefault();
    this.searchFromInput();
  }

  searchFromInput() {
    const input = this.#appTag.querySelector('input.search__input');
    const query = input.value.trim();
    const isInvalid = !this.validationLength(query.length);

    input.classList.toggle('bordered--red', isInvalid);
    if (!isInvalid) this.search(query);
  }

  // Only the latest search may change the page, answers can come in any order.
  async search(query) {
    const searchNumber = ++this.#searchNumber;

    try {
      const products = await this.fetchData(query, 1);
      if (searchNumber !== this.#searchNumber) return;

      this.#query = query;
      this.setPageNumber(1);
      this.rerenderMainInnerMarkup(products);
      if (!products.length) return;

      this.addLastSearches(query);
      setLocalStorage('searches', this.getLastSearches());
      this.rerenderSearchList();
      this.controlNaviTopBtnVisibility();
      this.controlNaviNextBtnVisibility(products);
    } catch (error) {
      if (searchNumber === this.#searchNumber) this.showLoadError(error);
    }
  }

  async showNextPage() {
    const searchNumber = this.#searchNumber;
    const nextPageNumber = this.getPageNumber() + 1;
    const button = this.#appTag.querySelector('.navigation__next');

    button.disabled = true;
    try {
      const products = await this.fetchData(this.#query, nextPageNumber);
      if (searchNumber !== this.#searchNumber) return;

      this.setPageNumber(nextPageNumber);
      this.insertProductItems(products);
      this.controlNaviNextBtnVisibility(products);
    } catch (error) {
      console.error(error);
    } finally {
      button.disabled = false;
    }
  }

  showLoadError(error) {
    console.error(error);
    this.#appTag.querySelector('.main').innerHTML =
      `<p class="error__products">${LOAD_ERROR_MSG}</p>`;
  }

  onImageError(event) {
    const image = event.target;
    if (image.nodeName !== 'IMG' || image.src.endsWith('/bottle.png')) return;
    image.src = './images/bottle.png';
  }

  onNaviNextBtn(event) {
    if (!event.target.classList.contains('navigation__next')) return;

    const productListTitle = this.#appTag.querySelector('.products__title').textContent;

    switch (productListTitle) {
      case 'Searching result:':
        this.showNextPage();
        break;

      case 'Random products:':
        this.insertRandomProductItems(PRODUCT_PER_RANDOM);
        break;
    }
  }

  onNaviTopBtn(event) {
    if (!event.target.classList.contains('navigation__top')) return;
    const firstProduct = this.#appTag.querySelector('.product__item');

    this.scrollToElement(firstProduct);
  }

  async onFavouritesBtn() {
    if (!this.getFavouriteIDs().length) return;

    const modalWindow = new Modal('Favourites');
    modalWindow.show();

    try {
      const products = await this.#api.getByIds(this.getFavouriteIDs());
      const content = modalWindow.setContent(this.makeFavouritesMarkup(products));

      content
        .querySelector('.favourites__list')
        .addEventListener('click', (event) => this.onFavouritesRemoveBtn(event, modalWindow));
    } catch (error) {
      console.error(error);
      modalWindow.setContent(LOAD_ERROR_MSG);
    }
  }

  onLastSearchesButton(event) {
    if (event.target.nodeName !== 'BUTTON') return;

    this.#appTag.querySelector('.search__input').value = event.target.textContent;
    this.searchFromInput();
  }

  onAddOrRemoveToFavouritesBtn(event) {
    const isAddBtn = 'Add';
    const isRemoveBtn = 'Remove';

    switch (event.target.textContent.trim()) {
      case isAddBtn:
        this.onAddBtn(event);
        break;

      case isRemoveBtn:
        this.onRemoveBtn(event);
        break;
    }
  }

  onAddBtn(event) {
    const isButton = event.target.nodeName === 'BUTTON';
    const isRemove = event.target.textContent === 'Add';
    if (!isButton && !isRemove) {
      return;
    }

    this.addToFavouriteIDs(event.target.dataset.id);
    setLocalStorage('favoriteIDs', this.getFavouriteIDs());
    this.setNewQuantityOnFavouritesBtn();
    this.changeBtnStatus();
  }

  onRemoveBtn(event) {
    const isButton = event.target.nodeName === 'BUTTON';
    const isRemove = event.target.textContent === 'Remove';
    if (!isButton && !isRemove) {
      return;
    }

    this.removeFromFavouriteIDs(event.target.dataset.id);
    setLocalStorage('favoriteIDs', this.getFavouriteIDs());
    this.setNewQuantityOnFavouritesBtn();
    this.changeBtnStatus();
  }

  onFavouritesRemoveBtn(event, modalWindow) {
    if (event.target.nodeName !== 'BUTTON') return;

    this.onRemoveBtn(event);
    event.target.closest('.favourites__item').remove();
    if (!this.getFavouriteIDsQuantity()) {
      modalWindow.close();
    }
  }

  async onProductsItem(event) {
    const item = event.target.closest('.product__item');
    const productID = item?.querySelector('[data-id]').dataset.id;
    if (!item || event.target.hasAttribute('data-id')) return;

    const modalWindow = new Modal('Product information');
    modalWindow.show();

    try {
      const [product] = await this.#api.getByIds([productID]);
      const content = modalWindow.setContent(this.makeProductCardMarkup(product));

      content
        .querySelector('[data-id]')
        .addEventListener('click', this.onSingleProductAddRemoveBtn.bind(this));
    } catch (error) {
      console.error(error);
      modalWindow.setContent(LOAD_ERROR_MSG);
    }
  }

  onSingleProductAddRemoveBtn(event) {
    const productID = event.target.dataset.id;

    this.onAddOrRemoveToFavouritesBtn(event);
    this.changeBtnStatus(productID);
  }

  fetchData(param, pageNumber) {
    return this.#api.search(param, pageNumber, PRODUCT_PER_PAGE);
  }

  showSavedDataNotice() {
    this.#appTag
      .querySelector('.header')
      .insertAdjacentHTML('beforeend', `<p class="notice" role="status">${SAVED_DATA_MSG}</p>`);
  }

  getLastSearches() {
    return this.#lastSearches;
  }

  setLastSearches(array) {
    this.#lastSearches = [...array];
  }

  addLastSearches(lastSearch) {
    const processedLastSearch = lastSearch.trim().toLowerCase();

    const filteredArray = this.getLastSearches().filter((elem) => elem !== processedLastSearch);
    this.#lastSearches = [...filteredArray, processedLastSearch];
  }

  insertProductItems(data) {
    const products = this.#appTag.querySelector('.product__list');
    const newItems = this.makeProductItemMarkup(data);

    products.insertAdjacentHTML('beforeend', newItems);
  }

  insertRandomProductItems(quantity) {
    this.#api
      .getRandom(quantity)
      .then((products) => this.insertProductItems(products))
      .catch((error) => console.error(error));
  }

  getPageNumber() {
    return this.#pageNumber;
  }

  setPageNumber(newNumber) {
    this.#pageNumber = newNumber;
  }

  setFavouriteIDs(IDs) {
    this.#favoriteIDs = [...IDs];
  }

  getFavouriteIDs() {
    return this.#favoriteIDs;
  }

  addToFavouriteIDs(newID) {
    this.#favoriteIDs = [...this.#favoriteIDs, newID];
  }

  removeFromFavouriteIDs(ID) {
    if (this.#favoriteIDs.includes(ID) === -1) return;
    const index = this.#favoriteIDs.indexOf(ID);

    this.#favoriteIDs = [
      ...this.#favoriteIDs.slice(0, index),
      ...this.#favoriteIDs.slice(index + 1),
    ];
  }

  getFavouriteIDsQuantity() {
    return this.getFavouriteIDs().length;
  }

  controlNaviTopBtnVisibility() {
    const naviTopBtn = this.#appTag.querySelector('.navigation__top');
    const firstProduct = this.#appTag.querySelector('.product__item');
    if (!naviTopBtn || !firstProduct) return;

    this.isElemInViewport(firstProduct, true)
      ? naviTopBtn.classList.add('hidden')
      : naviTopBtn.classList.remove('hidden');
  }

  // A page that is not full is the last one.
  controlNaviNextBtnVisibility(products) {
    this.#appTag
      .querySelector('.navigation__next')
      .classList.toggle('hidden', products.length < PRODUCT_PER_PAGE);
  }

  switchToAddBtn(element = event.target) {
    element.classList.replace('product__button--red', 'product__button');
    element.textContent = 'Add';
  }

  switchToRemoveBtn(element = event.target) {
    element.classList.replace('product__button', 'product__button--red');
    element.textContent = 'Remove';
  }

  setNewQuantityOnFavouritesBtn() {
    const favouritesQuantity = this.#appTag.querySelector('.button__favourites').firstElementChild;
    favouritesQuantity.textContent = this.getFavouriteIDsQuantity();
  }

  changeBtnStatus(ID = event.target.dataset.id) {
    const buttonsWithID = this.#appTag.querySelectorAll(`button[data-id='${ID}']`);
    const isIDinFavourites = this.isFavouritesIncludesProduct(ID);

    if (!buttonsWithID) {
      return;
    }

    buttonsWithID.forEach((button) =>
      isIDinFavourites ? this.switchToRemoveBtn(button) : this.switchToAddBtn(button),
    );
  }

  isFavouritesIncludesProduct(ID) {
    return this.getFavouriteIDs().includes(ID.toString());
  }

  isElemInViewport(elem, full) {
    const box = elem.getBoundingClientRect();
    const top = box.top;
    const left = box.left;
    const bottom = box.bottom;
    const right = box.right;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    let maxWidth = 0;
    let maxHeight = 0;
    if (full) {
      maxWidth = right - left;
      maxHeight = bottom - top;
    }
    return (
      Math.min(height, bottom) - Math.max(0, top) >= maxHeight &&
      Math.min(width, right) - Math.max(0, left) >= maxWidth
    );
  }

  validationLength(length) {
    return length >= SEARCH_VALID_LENGTH;
  }

  debounce(func, msDelay) {
    let timeout;

    return function () {
      const fnCall = () => {
        func.apply(this, arguments);
      };

      clearTimeout(timeout);

      timeout = setTimeout(fnCall, msDelay);
    };
  }

  scrollToElement(element) {
    element.scrollIntoView();
  }
}
