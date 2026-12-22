import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Favourites } from '../scripts/favourites.js';
import { brokenStorage, createStorage } from './fakeStorage.js';

test('a beer is added, removed and remembered', () => {
  const storage = createStorage();
  const onChange = mock.fn();
  const favourites = new Favourites({ storage, onChange });

  favourites.toggle(1);
  favourites.toggle(2);
  favourites.toggle(1);

  assert.deepEqual(favourites.ids, [2]);
  assert.equal(favourites.has(2), true);
  assert.equal(onChange.mock.callCount(), 3);
  assert.deepEqual(new Favourites({ storage }).ids, [2]);
});

test('ids saved as strings by the first version still work', () => {
  const storage = createStorage({ favoriteIDs: '["7","12","broken"]' });

  assert.deepEqual(new Favourites({ storage }).ids, [7, 12]);
});

test('favourites work without a storage', () => {
  mock.method(console, 'warn', () => {});
  const favourites = new Favourites({ storage: brokenStorage });

  favourites.toggle(3);

  assert.deepEqual(favourites.ids, [3]);
});
