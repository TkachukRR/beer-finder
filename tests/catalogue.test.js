import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { Catalogue, PAGE_SIZE } from '../scripts/catalogue.js';

const createBeers = (from, count) => Array.from({ length: count }, (_, i) => ({ id: from + i }));
const ids = (catalogue) => catalogue.state.beers.map((beer) => beer.id);

beforeEach(() => mock.method(console, 'error', () => {}));

test('random beers continue without repeats', async () => {
  const answers = [createBeers(1, 3), createBeers(3, 3)];
  const catalogue = new Catalogue({ getRandom: async () => answers.shift() }, () => {});

  await catalogue.showRandom();
  await catalogue.loadMore();

  assert.deepEqual(ids(catalogue), [1, 2, 3, 4, 5]);
  assert.equal(catalogue.state.hasMore, true);
});

test('a new search starts from the first page', async () => {
  const search = mock.fn(async (query, page) => createBeers(page * 100, PAGE_SIZE));
  const catalogue = new Catalogue({ search }, () => {});

  await catalogue.search('ipa');
  await catalogue.loadMore();
  await catalogue.search('stout');

  assert.deepEqual(
    search.mock.calls.map(({ arguments: [query, page] }) => [query, page]),
    [
      ['ipa', 1],
      ['ipa', 2],
      ['stout', 1],
    ],
  );
  assert.equal(catalogue.state.beers.length, PAGE_SIZE);
});

test('a page that is not full is the last one', async () => {
  const search = mock.fn(async () => createBeers(1, PAGE_SIZE - 1));
  const catalogue = new Catalogue({ search }, () => {});

  await catalogue.search('ipa');
  await catalogue.loadMore();

  assert.equal(catalogue.state.hasMore, false);
  assert.equal(search.mock.callCount(), 1);
});

test('a late answer to an older search is ignored', async () => {
  const answers = {};
  const search = (query) => new Promise((resolve) => (answers[query] = resolve));
  const catalogue = new Catalogue({ search }, () => {});

  const older = catalogue.search('ipa');
  const newer = catalogue.search('stout');
  answers.stout(createBeers(20, 1));
  await newer;
  answers.ipa(createBeers(10, 1));
  await older;

  assert.equal(catalogue.state.query, 'stout');
  assert.deepEqual(ids(catalogue), [20]);
});

test('a second click on "Load more" does not ask twice', async () => {
  const getRandom = mock.fn(async () => createBeers(1, 1));
  const catalogue = new Catalogue({ getRandom }, () => {});

  await catalogue.showRandom();
  await Promise.all([catalogue.loadMore(), catalogue.loadMore()]);

  assert.equal(getRandom.mock.callCount(), 2);
});

test('errors: a failed search is reported, a failed next page keeps the beers', async () => {
  let isDown = false;
  const search = async () => {
    if (isDown) throw new Error('down');
    return createBeers(1, PAGE_SIZE);
  };
  const statuses = [];
  const catalogue = new Catalogue({ search }, (state) => statuses.push(state.status));

  await catalogue.search('ipa');
  isDown = true;
  await catalogue.loadMore();
  assert.equal(catalogue.state.beers.length, PAGE_SIZE);
  assert.equal(catalogue.state.isLoadingMore, false);

  await catalogue.search('stout');
  assert.equal(catalogue.state.status, 'error');
  assert.deepEqual(statuses.slice(0, 2), ['loading', 'ready']);
});
