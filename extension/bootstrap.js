(() => {
  'use strict';
  // Docs checks its page-world annotation setting during startup. Extension
  // isolated-world globals are not visible to Docs, so load this tiny packaged
  // script early. It accepts no commands or document text from the page.
  function inject() {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('docs-bootstrap.js');
    script.onload = script.onerror = () => script.remove();
    document.documentElement.append(script);
  }
  if (document.documentElement) inject();
  else {
    const observer = new MutationObserver(() => {
      if (document.documentElement) { observer.disconnect(); inject(); }
    });
    observer.observe(document, {childList: true});
  }
})();
