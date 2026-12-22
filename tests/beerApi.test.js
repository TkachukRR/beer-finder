import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { beforeEach, mock, test } from 'node:test';
import { BeerApi } from '../scripts/beerApi.js';

const savedFile = await readFile(new URL('../data/beers.json', import.meta.url), 'utf8');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

// Answers for the service come from the test, the saved catalogue is the real file.
function createApi(service) {
  const urls = [];
  const onSavedData = mock.fn();
  const api = new BeerApi({
    onSavedData,
    fetch: async (url) => {
      const { href, protocol } = new URL(url);
      if (protocol === 'file:') return new Response(savedFile);
      urls.push(href);
      return service(new URL(href));
    },
  });
  return { api, urls, onSavedData };
}

const isDown = () => {
  throw new TypeError('Failed to fetch');
};

beforeEach(() => mock.method(console, 'warn', () => {}));

test('search asks the service for one page and builds the photo address', async () => {
  const { api, urls } = createApi(() => json([{ id: 366, name: 'Lost Lager', image: '366.png' }]));

  const [beer] = await api.search('lost & lager', 2, 10);

  assert.deepEqual(urls, [
    'https://punkapi.dev/api/v3/beers?page=2&per_page=10&beer_name=lost+%26+lager',
  ]);
  assert.equal(beer.image_url, 'https://punkapi.dev/api/v3/images/366.png');
});

test('search removes characters that break the pattern of the service', async () => {
  const { api, urls } = createApi(() => json([]));

  await api.search('ipa (2010)*', 1, 10);
  assert.equal(new URL(urls[0]).searchParams.get('beer_name'), 'ipa 2010');

  assert.deepEqual(await api.search('(((', 1, 10), []);
  assert.equal(urls.length, 1);
});

test('getByIds splits a long list into pages of 80', async () => {
  const { api, urls } = createApi((url) =>
    json(
      url.searchParams
        .get('ids')
        .split(',')
        .map((id) => ({ id: Number(id) })),
    ),
  );
  const ids = Array.from({ length: 100 }, (_, i) => String(i + 1));

  const beers = await api.getByIds(ids);

  assert.equal(urls.length, 2);
  assert.deepEqual(
    beers.map((beer) => String(beer.id)),
    ids,
  );
});

test('getRandom drops repeated beers', async () => {
  const { api } = createApi(() => json({ id: 7, name: 'Same' }));

  assert.equal((await api.getRandom(4)).length, 1);
});

for (const [reason, service] of [
  ['cannot be reached', isDown],
  ['answers with an error', () => json({}, 500)],
  ['answers with something else', () => new Response('<html></html>')],
]) {
  test(`the saved catalogue is used when the service ${reason}`, async () => {
    const { api, urls, onSavedData } = createApi(service);

    const [first, second] = await Promise.all([
      api.search('punk ipa', 1, 10),
      api.getByIds(['1', '2']),
    ]);
    const asked = urls.length;
    await api.search('punk', 1, 10);

    assert.ok(first.every((beer) => /punk ipa/i.test(beer.name)) && first.length > 0);
    assert.deepEqual(
      second.map((beer) => beer.id),
      [1, 2],
    );
    assert.equal(second[0].image_url, null);
    assert.equal(urls.length, asked, 'the service is not asked again');
    assert.equal(onSavedData.mock.callCount(), 1);
  });
}

test('the saved catalogue is split into pages and gives different random beers', async () => {
  const { api } = createApi(isDown);

  const page1 = await api.search('ipa', 1, 10);
  const page2 = await api.search('ipa', 2, 10);
  const random = await api.getRandom(20);

  assert.equal(page1.length, 10);
  assert.ok(!page2.some((beer) => page1.includes(beer)));
  assert.equal(new Set(random.map((beer) => beer.id)).size, 20);
});

test('an error is reported when the saved catalogue is missing too', async () => {
  const api = new BeerApi({ fetch: isDown });

  await assert.rejects(api.getRandom(1), /Failed to fetch/);
});
