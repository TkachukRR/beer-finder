import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { SearchHistory } from '../scripts/searchHistory.js';
import { createStorage } from './fakeStorage.js';

const createHistory = (...queries) => {
  const history = new SearchHistory({ storage: createStorage() });
  queries.forEach((query) => history.add(query));
  return history;
};

test('the newest search is the first and is not repeated', () => {
  assert.deepEqual(createHistory('ipa', 'stout', 'IPA').queries, ['ipa', 'stout']);
});

test('steps of typing one word are kept as one search', () => {
  assert.deepEqual(createHistory('lager', 'pun', 'punk', 'punk ipa').queries, [
    'punk ipa',
    'lager',
  ]);
});

test('five searches are kept and remembered', () => {
  const storage = createStorage();
  const history = new SearchHistory({ storage });
  ['one', 'two', 'three', 'four', 'five', 'six'].forEach((query) => history.add(query));

  assert.deepEqual(history.queries, ['six', 'five', 'four', 'three', 'two']);
  assert.deepEqual(new SearchHistory({ storage }).queries, history.queries);
});

test('a damaged record is ignored', () => {
  mock.method(console, 'warn', () => {});

  for (const searches of ['{oops', '{"a":1}', '[1,null]']) {
    assert.deepEqual(new SearchHistory({ storage: createStorage({ searches }) }).queries, []);
  }
});
