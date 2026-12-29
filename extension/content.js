(() => {
  'use strict';
  if (globalThis.__spellwiseLoaded) return;
  globalThis.__spellwiseLoaded = true;
  const {DocsAdapter} = globalThis.SpellWiseDocs;
  const {detect} = globalThis.SpellWiseEngine;
  const adapter = new DocsAdapter();
  let settings = {enabled: true, mode: 'anchored', theme: 'light'};
  let current = null, timer = null, busy = false, lastFocus = null;
  let message = 'Looking for Google Docs text…';
  const host = document.createElement('div');
  host.id = 'spellwise-extension';
  const shadow = host.attachShadow({mode: 'closed'});
  // All markup is static. Document text and suggestions are assigned via textContent.
  shadow.innerHTML = `
    <style>
      :host{all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;font:14px/1.5 system-ui,sans-serif;color:#29243d;color-scheme:light}
      *{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:3px solid #9989ff;outline-offset:3px}
      [hidden]{display:none!important}.mark{position:fixed;padding:0;border:0;border-bottom:2px wavy #e24e68;background:transparent;pointer-events:auto;border-radius:0;min-width:3px}.mark:hover,.mark:focus-visible{background:#e24e6818}
      .badge{position:fixed;bottom:18px;right:18px;max-width:310px;border:1px solid #dcd7ee;background:#fff;color:#514b70;padding:9px 14px;border-radius:12px;box-shadow:0 3px 16px #20163c18;font-size:12px;pointer-events:auto}
      .overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:#1d163a55}
      .overlay.anchored{pointer-events:none;background:transparent;display:block}.anchored .dialog{position:fixed;pointer-events:auto}
      .dialog{width:min(390px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;color:#29243d;border:1px solid #ddd5f4;border-radius:18px;padding:22px;box-shadow:0 16px 60px #22153630}
      .row{display:flex;align-items:center;justify-content:space-between;gap:12px}.eyebrow{color:#6d59cd;font-size:12px;letter-spacing:.08em;text-transform:uppercase;font-weight:700}h2{font-size:22px;line-height:1.2;margin:14px 0}p{color:#746c85;margin:8px 0 16px}label{display:block;font-weight:600;margin:12px 0 6px}.answer{font-size:27px;font-weight:700;padding:12px;background:#f3effd;border-radius:10px;color:#6450bf;overflow-wrap:anywhere}input{width:100%;padding:11px;border:1px solid #c9c1dc;border-radius:9px;background:transparent;color:inherit}button{border:0;border-radius:8px;padding:10px 12px;background:#6d59cd;color:white}.close,.skip{background:transparent;color:#736b83}.close{font-size:22px;padding:0 8px}.feedback{min-height:42px;padding:10px 0;font-size:13px;color:#a94356}button:disabled{opacity:.6;cursor:wait}
      .dark .dialog,.dark .badge{background:#242032;color:#f0ecf8;border-color:#49405e}.dark .answer{background:#39304f;color:#c7b7ff}.dark p,.dark .skip,.dark .close{color:#c1b8d2}.dark .feedback{color:#f1a8b6}
    </style>
    <div id="root"><div id="marks"></div><div class="badge" id="badge" role="status"></div>
      <div class="overlay" id="overlay" hidden><section class="dialog" role="dialog" aria-labelledby="practice-title" tabindex="-1">
        <div class="row"><span class="eyebrow">SpellWise · Practice</span><button class="close" id="dismiss" aria-label="Close practice">×</button></div>
        <h2 id="practice-title">Type the correct word</h2><p>Read the spelling, then type it yourself.</p>
        <div class="answer" id="answer"></div><label for="attempt">Now type it from memory</label>
        <input id="attempt" autocomplete="off" autocapitalize="off" spellcheck="false">
        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
        <div class="row"><button class="skip" id="skip">Skip for now</button><button id="submit">Check & fix word →</button></div>
      </section></div>
    </div>`;
  document.documentElement.append(host);
  const $ = id => shadow.getElementById(id);
  const dialog = shadow.querySelector('.dialog');
  const status = text => { message = text; $('badge').textContent = text; };
  const progress = async event => {
    try {
      const result = await chrome.runtime.sendMessage({type: 'spellwise:progress', event});
      return !!result?.ok;
    } catch { return false; }
  };

  function close(refocus = true) {
    if (busy) return;
    current = null;
    $('overlay').hidden = true;
    if (refocus) lastFocus?.focus({preventScroll: true});
  }

  function position() {
    if (!current || settings.mode !== 'anchored') return;
    if (!adapter.fresh(current.target)) { close(false); return; }
    const r = adapter.locate({...current.target, bounds: current.target.node.getBoundingClientRect()}, current.finding);
    if (!r || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) { close(false); return; }
    const width = dialog.offsetWidth, height = dialog.offsetHeight;
    dialog.style.left = Math.max(12, Math.min(innerWidth - width - 12, r.left + (r.width - width) / 2)) + 'px';
    const top = r.top - height - 10 >= 12 ? r.top - height - 10 : r.bottom + 10;
    dialog.style.top = Math.max(12, Math.min(innerHeight - height - 12, top)) + 'px';
  }

  function open(target, finding) {
    if (busy || !adapter.fresh(target)) return;
    lastFocus = document.activeElement;
    current = {target, finding, recorded: false};
    $('submit').disabled = false; $('attempt').disabled = false;
    $('answer').textContent = finding.replacement;
    $('attempt').value = '';
    $('feedback').textContent = '';
    $('overlay').classList.toggle('anchored', settings.mode === 'anchored');
    dialog.setAttribute('aria-modal', String(settings.mode === 'modal'));
    dialog.style.left = ''; dialog.style.top = '';
    $('overlay').hidden = false;
    position();
    if (current) $('attempt').focus({preventScroll: true});
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; scan(); }, 300);
  }

  function scan() {
    if (busy) { schedule(); return; }
    if (current && !adapter.fresh(current.target)) close(false);
    $('marks').replaceChildren();
    $('badge').hidden = !settings.enabled;
    if (!settings.enabled) { close(false); message = 'SpellWise is paused.'; return; }
    const runs = adapter.scan();
    let count = 0;
    const fragment = document.createDocumentFragment();
    for (const run of runs) {
      for (const finding of detect(run.text)) {
        if (count >= 200) break;
        const r = adapter.locate(run, finding);
        if (!r) continue;
        const button = document.createElement('button');
        button.className = 'mark';
        button.setAttribute('aria-label', 'Practice spelling: ' + finding.word);
        button.title = 'SpellWise: practice “' + finding.word + '”';
        Object.assign(button.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'});
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', () => open(run, finding));
        fragment.append(button); count++;
      }
    }
    $('marks').append(fragment);
    status(runs.length ? `SpellWise · ${count}${count === 200 ? '+' : ''} possible spelling ${count === 1 ? 'error' : 'errors'} · Experimental`
      : 'SpellWise · Docs text unavailable. Try scrolling or refreshing.');
    position();
  }

  async function submit() {
    if (!current || busy) return;
    const session = current;
    const value = $('attempt').value.trim();
    if (!value) { $('feedback').textContent = 'Type the word before checking.'; return; }
    const correct = value.toLowerCase() === session.finding.replacement.toLowerCase();
    // Set before awaiting storage so double Enter cannot record two attempts.
    const first = !session.recorded;
    session.recorded = true;
    if (first) void progress(correct ? 'first-correct' : 'first-incorrect');
    if (!correct) {
      $('feedback').textContent = 'Not quite. Look at the spelling and try again.';
      $('attempt').select(); return;
    }
    busy = true;
    $('submit').disabled = true;
    $('dismiss').disabled = true;
    $('skip').disabled = true;
    $('attempt').disabled = true;
    $('overlay').hidden = true;
    $('marks').hidden = true;
    let result;
    try { result = await adapter.replace(session.target, session.finding); }
    catch { result = {ok: false, reason: 'The Docs editor could not complete the edit. Check the document before retrying.'}; }
    busy = false;
    for (const id of ['submit', 'dismiss', 'skip', 'attempt']) $(id).disabled = false;
    $('marks').hidden = false;
    if (result.ok) {
      const saved = await progress('fixed');
      close(); scan();
      status(saved ? 'SpellWise · Correct spelling, word fixed!' : 'SpellWise · Word fixed, but progress could not be saved.');
    } else {
      // Keep the feedback visible even if Docs rebuilt the original SVG run.
      // Never retry an unconfirmed edit with the old target.
      current = null;
      $('overlay').classList.remove('anchored');
      dialog.setAttribute('aria-modal', 'true');
      dialog.style.left = ''; dialog.style.top = '';
      $('feedback').textContent = result.reason;
      $('submit').disabled = true;
      $('attempt').disabled = true;
      $('overlay').hidden = false;
      $('dismiss').focus({preventScroll: true});
    }
  }

  $('submit').addEventListener('click', () => void submit());
  for (const id of ['dismiss', 'skip']) $(id).addEventListener('click', () => {
    $('submit').disabled = false; $('attempt').disabled = false; close();
  });
  $('overlay').addEventListener('click', event => { if (event.target === $('overlay')) close(); });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter' && event.target === $('attempt')) { event.preventDefault(); void submit(); }
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab' && dialog.getAttribute('aria-modal') === 'true') {
      const items = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
      const index = items.indexOf(shadow.activeElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1)?.focus(); }
      else if (!event.shiftKey && index === items.length - 1) { event.preventDefault(); items[0]?.focus(); }
    }
  });
  document.addEventListener('pointerdown', event => {
    if (settings.mode === 'anchored' && !event.composedPath().includes(host)) close(false);
  }, true);
  for (const event of ['scroll', 'resize']) window.addEventListener(event, () => {
    // Old word bounds must never remain clickable while the viewport moves.
    $('marks').replaceChildren(); position(); schedule();
  }, true);
  new ResizeObserver(position).observe(dialog);
  new MutationObserver(records => {
    const relevant = records.some(record => record.target.closest?.('.kix-canvas-tile-content') ||
      record.target.matches?.('.kix-page,.kix-appview-editor') ||
      [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 &&
        (node.matches('.kix-canvas-tile-content') || node.querySelector('.kix-canvas-tile-content'))));
    if (relevant) { $('marks').replaceChildren(); schedule(); }
  }).observe(document.body, {subtree: true, childList: true, attributes: true,
    attributeFilter: ['aria-label', 'transform', 'data-font-css', 'width', 'height', 'style']});
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.type === 'spellwise:status') respond({message});
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of ['enabled', 'mode', 'theme']) if (changes[key]) settings[key] = changes[key].newValue ?? ({enabled: true, mode: 'anchored', theme: 'light'})[key];
    $('root').classList.toggle('dark', settings.theme === 'dark');
    if (changes.mode || changes.enabled) close(false);
    scan();
  });
  chrome.storage.local.get(['enabled', 'mode', 'theme']).then(values => {
    settings = {...settings, ...values};
    $('root').classList.toggle('dark', settings.theme === 'dark'); scan();
  }).catch(() => status('SpellWise · Reload the extension and refresh this document.'));
})();
