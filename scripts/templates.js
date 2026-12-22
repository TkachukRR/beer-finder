import { html } from './html.js';

const NO_PHOTO = './images/bottle.webp';

export const favouriteLabel = (isFavourite) =>
  isFavourite ? 'Remove favourite' : 'Add to favourites';

const photo = (beer, size) =>
  html`<img
    src="${beer.image_url ?? NO_PHOTO}"
    data-fallback="${NO_PHOTO}"
    alt=""
    width="${size}"
    height="${size * 3}"
    loading="lazy"
  />`;

const favouriteButton = (beer, isFavourite) =>
  html`<button
    class="button button--favourite"
    type="button"
    data-toggle-favourite="${beer.id}"
    data-active="${isFavourite}"
  >
    <span data-label>${favouriteLabel(isFavourite)}</span>
    <span class="visually-hidden">: ${beer.name}</span>
  </button>`;

const fact = (label, value) =>
  value !== null &&
  value !== undefined &&
  html`<div class="fact">
    <dt>${label}</dt>
    <dd>${value}</dd>
  </div>`;

const strength = (beer) => fact('ABV', beer.abv && `${beer.abv}%`);

export const beerCard = (beer, isFavourite) =>
  html`<li class="beer">
    <div class="beer__photo">${photo(beer, 60)}</div>
    <div class="beer__content">
      <h3 class="beer__name">
        <button type="button" data-open-beer="${beer.id}">${beer.name}</button>
      </h3>
      ${beer.tagline && html`<p class="beer__tagline">${beer.tagline}</p>`}
      <dl class="facts">${strength(beer)} ${fact('IBU', beer.ibu)}</dl>
      ${beer.description && html`<p class="beer__description">${beer.description}</p>`}
      ${favouriteButton(beer, isFavourite)}
    </div>
  </li>`;

export const beerDetails = (beer, isFavourite) =>
  html`<article class="details">
    <div class="beer__photo details__photo">${photo(beer, 100)}</div>
    <div class="details__content">
      ${beer.tagline && html`<p class="beer__tagline">${beer.tagline}</p>`}
      <dl class="facts">
        ${strength(beer)} ${fact('IBU', beer.ibu)} ${fact('EBC', beer.ebc)}
        ${fact('First brewed', beer.first_brewed)}
      </dl>
      ${beer.description && html`<p>${beer.description}</p>`}
      <h3 class="details__subtitle">Goes well with</h3>
      <ul class="details__food">
        ${beer.food_pairing.map((food) => html`<li>${food}</li>`)}
      </ul>
      ${favouriteButton(beer, isFavourite)}
    </div>
  </article>`;

export const favouritesList = (beers) =>
  html`<ul class="favourites">
    ${beers.map(
      (beer) =>
        html`<li class="favourites__item">
          <span>${beer.name}</span>
          <button class="button button--quiet" type="button" data-remove-favourite="${beer.id}">
            Remove<span class="visually-hidden"> ${beer.name}</span>
          </button>
        </li>`,
    )}
  </ul>`;

export const historyItem = (query) =>
  html`<li><button class="chip" type="button" data-query="${query}">${query}</button></li>`;

export const message = (text) => html`<p>${text}</p>`;
