import test from 'node:test';
import assert from 'node:assert/strict';
import {access, readFile, readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);

test('build packages manifest resources and CSP-compatible local scripts', async () => {
  execFileSync(process.execPath, ['scripts/build.mjs'], {cwd: root});
  const dist = new URL('dist/', root);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', dist), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage']);
  for (const declaration of manifest.content_scripts) {
    assert.deepEqual(declaration.matches, ['https://docs.google.com/document/d/*']);
    for (const file of declaration.js) await access(new URL(file, dist));
  }
  await access(new URL(manifest.background.service_worker, dist));
  for (const entry of manifest.web_accessible_resources) for (const file of entry.resources) await access(new URL(file, dist));
  for (const page of ['index.html', manifest.action.default_popup]) {
    const html = await readFile(new URL(page, dist), 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i);
    assert.doesNotMatch(html, /\son\w+\s*=/i);
    for (const [, resource] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.doesNotMatch(resource, /^https?:/);
      await access(new URL(resource, dist));
    }
  }
  for (const directory of [dist, new URL('src/', dist)]) {
    for (const file of await readdir(directory)) {
      if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, directory))]);
    }
  }
});
