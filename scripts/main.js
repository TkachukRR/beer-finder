import { App } from './app.js';
import { BeerApi } from './beerApi.js';
import { Favourites } from './favourites.js';
import { SearchHistory } from './searchHistory.js';

const app = new App({
  api: new BeerApi({
    onSavedData: () =>
      app.showNotice(
        'The beer service is not available. Showing saved data without photos and descriptions.',
      ),
  }),
  favourites: new Favourites({ onChange: () => app.renderFavourites() }),
  history: new SearchHistory(),
});

app.start();
