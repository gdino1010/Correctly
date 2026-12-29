import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/engine.js';
const {detect, matchCase, suggest} = globalThis.SpellWiseEngine;

test('prototype sample produces exact replacement ranges', () => {
  const text = 'I went to the restaraunt and recieved my order.';
  const findings = detect(text);
  assert.deepEqual(findings.map(f => [f.word, f.replacement]), [['restaraunt', 'restaurant'], ['recieved', 'received']]);
  for (const f of findings) assert.equal(text.slice(f.start, f.end), f.word);
});

test('repeated words and newlines retain separate occurrence offsets', () => {
  const text = 'recieved\nrecieved';
  assert.deepEqual(detect(text).map(f => f.start), [0, 9]);
});

test('capitalization, acronyms, ignored words, and known words', () => {
  assert.equal(detect('Recieved')[0].replacement, 'Received');
  assert.deepEqual(detect('NASA API github okay restaurant received'), []);
  assert.equal(matchCase('received', 'RECIEVED'), 'RECEIVED');
  assert.equal(suggest('restaurant'), null);
});

test('dictionary search finds a single-edit spelling suggestion and caches it', () => {
  assert.equal(suggest('helllo'), 'hello');
  assert.equal(suggest('helllo'), 'hello');
  assert.equal(suggest('z'.repeat(30)), null);
});
