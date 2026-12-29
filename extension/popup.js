'use strict';
const $ = id => document.getElementById(id);
function renderStats(stats = {}) {
  $('attempts').textContent = stats.attempts || 0;
  $('fixed').textContent = stats.fixed || 0;
  $('accuracy').textContent = stats.attempts ? Math.round(stats.firstTries / stats.attempts * 100) + '%' : '—';
}
async function init() {
  const {enabled = true, mode = 'anchored', theme = 'light', stats} = await chrome.storage.local.get(['enabled', 'mode', 'theme', 'stats']);
  $('enabled').checked = enabled; $('mode').value = mode; $('theme').value = theme;
  document.body.classList.toggle('dark', theme === 'dark'); renderStats(stats);
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  try {
    const status = await chrome.tabs.sendMessage(tab.id, {type: 'spellwise:status'});
    $('connection').textContent = status.message;
  } catch { $('connection').textContent = 'Open a Google Doc and refresh it to connect SpellWise.'; }
}
for (const key of ['enabled', 'mode', 'theme']) {
  $(key).addEventListener('change', async () => {
    try {
      await chrome.storage.local.set({[key]: key === 'enabled' ? $(key).checked : $(key).value});
      if (key === 'theme') document.body.classList.toggle('dark', $('theme').value === 'dark');
      if (key === 'enabled') $('connection').textContent = $('enabled').checked ? 'Enabled. Refresh the document if needed.' : 'SpellWise is paused.';
    } catch { $('connection').textContent = 'Could not save settings. Reload the extension and try again.'; }
  });
}
chrome.storage.onChanged.addListener(changes => { if (changes.stats) renderStats(changes.stats.newValue); });
$('demo').addEventListener('click', () => chrome.tabs.create({url: chrome.runtime.getURL('index.html')}));
init().catch(() => { $('connection').textContent = 'Unable to read settings. Reload the extension.'; });
