import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlToText } from './web.mjs';

test('characters written as codes are read as the character', () => {
  assert.equal(htmlToText('Dolly&#x27;s'), "Dolly's");
  assert.equal(htmlToText('Dolly&#039;s &#39;n&#8217; &rsquo;'), "Dolly's 'n’ '");
  assert.equal(htmlToText('&#36;5 &#x26; &dollar;6, 4&#8211;7pm'), '$5 & $6, 4–7pm');
  assert.equal(htmlToText('Dog &amp; Bone&#160;Tavern'), 'Dog & Bone Tavern');
});

test('odd codes are left alone and nothing is decoded twice', () => {
  assert.equal(htmlToText('&#0; &#99999999; &amp;#39;'), '&#0; &#99999999; &#39;');
});
