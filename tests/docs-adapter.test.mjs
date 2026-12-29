import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../extension/docs-adapter.js', import.meta.url), 'utf8');

function fixture({selected = 'recieved', stale = false, selectionX = 100, editable = true} = {}) {
  let text = 'recieved', edits = 0;
  const rect = {left: 100, top: 100, width: 80, height: 20, right: 180, bottom: 120};
  const node = {
    isConnected: true,
    getAttribute: name => name === 'aria-label' ? text : '16px Arial',
    getBoundingClientRect: () => rect,
    getScreenCTM: () => ({a: 1, b: 0, c: 0, d: 1})
  };
  const parent = {isConnected: true, querySelectorAll: () => [node]};
  node.parentElement = parent;
  const editorDoc = {
    getSelection: () => ({rangeCount: 1, toString: () => selected,
      getRangeAt: () => ({commonAncestorContainer: {nodeType: 1, closest: () => editable ? {} : null},
        getBoundingClientRect: () => ({...rect, left: selectionX, right: selectionX + 80})})}),
    execCommand(command, ui, value) { assert.equal(command, 'insertText'); edits++; text = value; return true; }
  };
  const doc = {
    createElement: () => ({getContext: () => ({measureText: value => ({width: value.length * 10})})}),
    querySelectorAll: () => [node],
    querySelector: () => ({contentDocument: editorDoc, getBoundingClientRect: () => ({left: 0, top: 0})}),
    elementFromPoint: () => ({closest: () => ({}), dispatchEvent() {}})
  };
  const context = vm.createContext({document: doc, innerWidth: 1200, innerHeight: 800,
    getComputedStyle: () => ({font: '16px Arial'}), window: {},
    MouseEvent: class {}, setTimeout: fn => setTimeout(fn, 0)});
  vm.runInContext(source, context);
  const adapter = new context.SpellWiseDocs.DocsAdapter(doc);
  const target = {...adapter.scan()[0], text: stale ? 'other word' : text};
  const finding = {start: 0, end: 8, word: 'recieved', replacement: 'received'};
  return {adapter, target, finding, edits: () => edits, node};
}

test('maps a word within the labelled SVG text run', () => {
  const f = fixture();
  const rect = f.adapter.locate(f.target, f.finding);
  assert.equal(rect.left, 100); assert.equal(rect.width, 80);
});

test('refuses stale occurrence without editing', async () => {
  const f = fixture({stale: true});
  assert.equal((await f.adapter.replace(f.target, f.finding)).ok, false);
  assert.equal(f.edits(), 0);
});

test('refuses wrong or unavailable editor selection', async () => {
  for (const selected of ['', 'otherword', 'recieved received']) {
    const f = fixture({selected});
    assert.equal((await f.adapter.replace(f.target, f.finding)).ok, false);
    assert.equal(f.edits(), 0);
  }
});

test('same word at a different screen position is not replaced', async () => {
  const f = fixture({selectionX: 500});
  assert.equal((await f.adapter.replace(f.target, f.finding)).ok, false);
  assert.equal(f.edits(), 0);
});

test('non-editable selection is rejected', async () => {
  const f = fixture({editable: false});
  assert.equal((await f.adapter.replace(f.target, f.finding)).ok, false);
  assert.equal(f.edits(), 0);
});

test('verified editor selection uses native input and confirms rendered change', async () => {
  const f = fixture();
  assert.equal((await f.adapter.replace(f.target, f.finding)).ok, true);
  assert.equal(f.edits(), 1);
  assert.equal(f.node.getAttribute('aria-label'), 'received');
});
