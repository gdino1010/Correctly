(() => {
  'use strict';
  const selector = '.kix-canvas-tile-content svg rect[aria-label]';
  const overlaps = (a, b) => a.width > 0 && a.height > 0 &&
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  class DocsAdapter {
    constructor(doc = document) {
      this.doc = doc;
      this.context = doc.createElement('canvas').getContext('2d');
    }

    scan() {
      const runs = [];
      const viewport = {left: 0, top: 0, right: innerWidth, bottom: innerHeight};
      for (const node of this.doc.querySelectorAll(selector)) {
        const text = node.getAttribute('aria-label');
        const bounds = node.getBoundingClientRect();
        if (!text?.trim() || !overlaps(bounds, viewport)) continue;
        const matrix = node.getScreenCTM();
        // Rotation/skew cannot be mapped with a horizontal underline.
        if (!matrix || Math.abs(matrix.b) > .01 || Math.abs(matrix.c) > .01) continue;
        runs.push({node, text, bounds});
      }
      return runs;
    }

    locate(run, finding) {
      if (!this.context) return null;
      const font = run.node.getAttribute('data-font-css');
      this.context.font = font || getComputedStyle(run.node).font || '11pt Arial';
      const full = this.context.measureText(run.text).width;
      if (!full) return null;
      const scale = run.bounds.width / full;
      const left = run.bounds.left + this.context.measureText(run.text.slice(0, finding.start)).width * scale;
      const width = this.context.measureText(run.text.slice(finding.start, finding.end)).width * scale;
      return {left, top: run.bounds.top, width, height: run.bounds.height,
        right: left + width, bottom: run.bounds.bottom};
    }

    fresh(target) {
      return target.node.isConnected && target.node.getAttribute('aria-label') === target.text;
    }

    async replace(target, finding) {
      if (!this.fresh(target)) return {ok: false, reason: 'The text changed. Close practice and click the word again.'};
      if (target.text.slice(finding.start, finding.end) !== finding.word) return {ok: false, reason: 'The original word could not be verified.'};
      const bounds = target.node.getBoundingClientRect();
      const word = this.locate({...target, bounds}, finding);
      if (!word || word.left < 0 || word.right > innerWidth || word.top < 0 || word.bottom > innerHeight) {
        return {ok: false, reason: 'The word moved out of view. Scroll to it and try again.'};
      }
      const x = word.left + word.width / 2, y = word.top + word.height / 2;
      const hit = this.doc.elementFromPoint(x, y);
      if (!hit?.closest('.kix-appview-editor')) return {ok: false, reason: 'The document is covered by another window or menu.'};
      // Ask the editor to select the clicked word. Synthetic pointer handling varies
      // across Docs versions; never assume that this successfully selected anything.
      for (const [type, detail] of [['mousedown', 1], ['mouseup', 1], ['click', 1], ['mousedown', 2], ['mouseup', 2], ['click', 2], ['dblclick', 2]]) {
        hit.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, view: window,
          clientX: x, clientY: y, button: 0, buttons: type === 'mousedown' ? 1 : 0, detail}));
      }
      await delay(80);
      if (!this.fresh(target)) return {ok: false, reason: 'The document changed during selection. Please try again.'};
      const frame = this.doc.querySelector('.docs-texteventtarget-iframe');
      let editorDoc;
      try { editorDoc = frame?.contentDocument; } catch { /* inaccessible editor */ }
      if (!editorDoc) return {ok: false, reason: 'This Docs editor does not expose a supported editing surface.'};
      const selection = editorDoc.getSelection();
      const range = selection?.rangeCount === 1 ? selection.getRangeAt(0) : null;
      const editable = range?.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer : range?.commonAncestorContainer.parentElement;
      // A real editable selection and geometry at this occurrence are mandatory.
      // Text equality alone could select a different occurrence of the same word.
      if (selection?.toString() !== finding.word || !editable?.closest('[contenteditable="true"]')) {
        return {ok: false, reason: 'Docs did not expose the selected word. Automatic replacement is unavailable in this editor version.'};
      }
      const frameBounds = frame.getBoundingClientRect();
      const selectedBounds = range.getBoundingClientRect();
      const mapped = {left: selectedBounds.left + frameBounds.left, right: selectedBounds.right + frameBounds.left,
        top: selectedBounds.top + frameBounds.top, bottom: selectedBounds.bottom + frameBounds.top,
        width: selectedBounds.width, height: selectedBounds.height};
      if (!overlaps(mapped, word)) return {ok: false, reason: 'The selected occurrence could not be verified. No replacement was attempted.'};
      const expected = target.text.slice(0, finding.start) + finding.replacement + target.text.slice(finding.end);
      const parent = target.node.parentElement;
      const labels = Array.from(parent.querySelectorAll('[aria-label]'));
      const expectedParent = labels.map(n => n === target.node ? expected : n.getAttribute('aria-label')).join('\n');
      // execCommand uses the editor's input path and native undo, unlike replacing
      // canvas/DOM labels. No clipboard, debugger, or document-wide text rewrite.
      if (!editorDoc.execCommand('insertText', false, finding.replacement)) {
        return {ok: false, reason: 'Google Docs rejected the edit. No retry was attempted.'};
      }
      for (let i = 0; i < 10; i++) {
        await delay(100);
        if (parent.isConnected) {
          const after = Array.from(parent.querySelectorAll('[aria-label]'), n => n.getAttribute('aria-label')).join('\n');
          if (after === expectedParent) return {ok: true};
        }
      }
      return {ok: false, reason: 'The edit could not be confirmed. Check the document before retrying; use Undo if needed.'};
    }
  }

  globalThis.SpellWiseDocs = Object.freeze({DocsAdapter, overlaps});
})();
