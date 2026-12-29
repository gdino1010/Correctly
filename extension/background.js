'use strict';
// Serialize progress updates so two document tabs cannot overwrite each other.
let pending = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'spellwise:progress' || !sender.tab ||
      !/^https:\/\/docs\.google\.com\/document\/d\//.test(sender.url || '')) return;
  if (!['first-correct', 'first-incorrect', 'fixed'].includes(message.event)) return;
  pending = pending.catch(() => {}).then(async () => {
    const {stats = {attempts: 0, firstTries: 0, fixed: 0}} = await chrome.storage.local.get('stats');
    if (message.event === 'fixed') stats.fixed++;
    else { stats.attempts++; if (message.event === 'first-correct') stats.firstTries++; }
    await chrome.storage.local.set({stats});
  });
  pending.then(() => respond({ok: true}), () => respond({ok: false}));
  return true;
});
