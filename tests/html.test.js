import assert from 'node:assert/strict';
import { test } from 'node:test';
import { html } from '../scripts/html.js';

test('html escapes values, also inside attributes', () => {
  const text = `<img src="x" onerror='a & b'>`;

  assert.equal(
    String(html`<p title="${text}">${text}</p>`),
    '<p title="&lt;img src=&quot;x&quot; onerror=&#39;a &amp; b&#39;&gt;">' +
      '&lt;img src=&quot;x&quot; onerror=&#39;a &amp; b&#39;&gt;</p>',
  );
});

test('html keeps its own markup, joins lists and escapes the texts in them', () => {
  const items = ['a', '<b>'].map((text) => html`<b>${text}</b>`);

  assert.equal(String(html`<p>${items}</p>`), '<p><b>a</b><b>&lt;b&gt;</b></p>');
  assert.equal(String(html`${['<i>', 1]}`), '&lt;i&gt;1');
});

test('html leaves out missing values, but not zero', () => {
  assert.equal(String(html`${null}${undefined}${false}${''}${0}`), '0');
});
