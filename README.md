# SpellWise

An offline spelling-practice prototype packaged as an experimental Chrome
Manifest V3 extension for Google Docs. The original SpellWise HTML design is
also available as a standalone demo.

## Build and load locally

Requires Node.js 20 or newer and desktop Chrome. There are no npm dependencies;
you do not need to run `npm install`.

```sh
npm test
npm run build
```

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** in the top right.
3. Click **Load unpacked** and choose this project's **dist** folder.
4. Open a disposable Google Doc in **Editing** mode, or refresh an existing one.
5. Pin SpellWise from Chrome's Extensions menu and open its toolbar popup.
6. Type `I went to the restaraunt and recieved my order.` and wait briefly.
7. Click a SpellWise underline, type the displayed correct spelling, and press
   Enter or **Check & fix word**.

The toolbar popup controls enable/disable, light/dark appearance, and anchored
versus full-screen practice. It also shows connection status and saved practice
statistics. Click **Open practice demo** for the original standalone experience.

After changing code, run `npm run build`, click **Reload** on SpellWise in
`chrome://extensions`, then refresh the Google Doc. Keep the same `dist` path so
Chrome retains the extension identity and local progress. Do not load the project
root; `manifest.json` is generated inside `dist`.

## Google Docs integration status

**Live Google Docs behavior has not been verified.** The browser automation tool
could not start in the development environment. Automated tests use simulated
editor surfaces; they do not prove compatibility with Google's current editor.

The adapter requests Docs canvas annotations at document startup and reads visible
SVG text labels and bounds. This is an experimental, undocumented Docs integration
that Google can change or decline to expose. Refresh after installing. If the
badge says **Docs text unavailable**, the extension cannot read this editor; it
does not mean that the document has no spelling errors. Scrolling can bring newly
rendered text into scope. Underline positions use proportional font measurements
and may be approximate with mixed fonts, ligatures, and unusual formatting. At
most 200 findings are rendered at once.

After a correct practice answer, the adapter asks Docs to select the clicked word.
It attempts native text insertion only if a real editable selection exposes both
the exact original spelling and screen bounds at that occurrence. If Docs hides
the selection in its internal canvas model, **automatic replacement will be
refused**, even if underlines work. It never silently substitutes a paste-in editor
or rewrites document labels. Resolving this limitation requires inspecting a live
Docs session; automatic replacement is not guaranteed in this initial build.

An edit is counted as fixed only after the expected rendered text change is
observed. If an edit cannot be confirmed, the extension stops and asks you to
inspect the document before retrying. Test on a disposable document and verify
native Undo and formatting preservation locally. Read-only, pageless, mobile,
offline Docs, tables, collaboration, and non-English spelling are not verified.

## Local verification checklist

- Confirm the extension loads without errors on `chrome://extensions`.
- Test both popup modes and light/dark appearance; close using Skip, ×, Escape,
  and the modal backdrop. Verify Tab focus stays within the full-screen dialog.
- Submit a wrong answer, then the correct answer. Verify first-try accuracy and
  practiced totals; only a confirmed document edit should increase **Fixed**.
- Type the same misspelling twice. Practice the second occurrence and verify
  that only that occurrence changes.
- While practice is open, change or delete the original text. Confirm the old
  occurrence cannot be replaced.
- Scroll, resize, and change Docs zoom. Check underline alignment and popup
  positioning; verify typing in practice never enters text in the document.
- Check formatted text and Undo after any successful replacement. Verify
  read-only Docs cannot be changed and unrelated sites show no SpellWise UI.
- Open two Docs tabs and practice in each, then refresh/reload to check progress
  and settings persistence. Pause SpellWise and confirm underlines disappear.

## Standalone demo

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. The demo is the original textarea-based SpellWise
prototype with clickable underlines, popup modes, and progress in browser local
storage. Its progress is separate from extension progress. It is useful for
checking the design and practice flow, but does not validate Google Docs support.

## Implementation and privacy

- `extension/` contains the manifest, Docs adapter, isolated practice UI, bundled
  dictionary, popup, and a worker that serializes progress updates between tabs.
- `scripts/` builds the unpacked extension and serves the standalone demo using
  Node's standard library. `npm run preview` also serves the source demo.
- `tests/` checks spelling ranges/capitalization, replacement safety guards,
  progress serialization, and packaging. Run `npm test` after changes.

Only Google Docs document URLs receive the extension's content scripts. The only
API permission is `storage`; there is no clipboard, debugger, account, backend,
analytics, or external AI service. Document text stays in page memory. Extension
storage contains enable/mode/theme preferences and aggregate practice counters.
The dictionary and all executable code are packaged locally. False positives,
especially names and uncommon words, remain possible.

Chrome reference: [content scripts and isolated worlds](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts).
Docs annotation behavior is undocumented; see the [Chromium extension discussion](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/OP03CIUfews).
