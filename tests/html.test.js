import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml } from '../scripts/html.js';

test('escapeHtml leaves no markup and no way out of an attribute', () => {
  assert.equal(
    escapeHtml(`<img src="x" onerror='a & b'>`),
    '&lt;img src=&quot;x&quot; onerror=&#39;a &amp; b&#39;&gt;',
  );
});
