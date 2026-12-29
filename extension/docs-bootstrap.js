(() => {
  'use strict';
  const src = document.currentScript?.src;
  if (!src) return;
  const url = new URL(src);
  if (url.protocol !== 'chrome-extension:' || !/^[a-p]{32}$/.test(url.host)) return;
  // Experimental Docs annotation opt-in. Google may ignore this setting; the
  // adapter must still detect missing labels and report unsupported editors.
  if (!window._docs_annotate_canvas_by_ext) window._docs_annotate_canvas_by_ext = url.host;
})();
