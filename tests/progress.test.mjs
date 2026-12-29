import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

test('serializes progress across document tabs and rejects unrelated senders', async () => {
  let listener, stored;
  const chrome = {runtime: {onMessage: {addListener(fn) { listener = fn; }}},
    storage: {local: {
      async get() { await new Promise(resolve => setTimeout(resolve, 2)); return {stats: stored && {...stored}}; },
      async set({stats}) { stored = stats; }
    }}};
  const source = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
  vm.runInNewContext(source, {chrome, Promise});
  const sender = {tab: {id: 1}, url: 'https://docs.google.com/document/d/test/edit'};
  const send = event => new Promise(resolve => listener({type: 'spellwise:progress', event}, sender, resolve));
  await Promise.all([send('first-correct'), send('first-incorrect'), send('fixed')]);
  assert.equal(stored.attempts, 2); assert.equal(stored.firstTries, 1); assert.equal(stored.fixed, 1);
  assert.equal(listener({type: 'spellwise:progress', event: 'fixed'}, {tab: {id: 2}, url: 'https://example.com'}, () => {}), undefined);
  assert.equal(stored.fixed, 1);
});
