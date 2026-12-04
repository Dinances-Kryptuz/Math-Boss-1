// Structural guarantees: what the deployed files may and may not contain.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const walk = (dir: string, out: string[] = []): string[] => {
  for (const f of readdirSync(dir)) {
    if (['node_modules', 'dist', 'deploy', '.git'].includes(f)) continue;
    const p = join(dir, f);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
};
const rel = (p: string) => relative(ROOT, p).split('\\').join('/');
const sources = walk(ROOT).filter((f) => /\.(ts|tsx|mjs|json|html)$/.test(f) && !/package-lock/.test(f));

async function inputsOf(entry: string): Promise<string[]> {
  const r = await build({
    entryPoints: [join(ROOT, entry)],
    bundle: true,
    write: false,
    metafile: true,
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env': '{"DEV":false}' },
    logLevel: 'silent',
    platform: 'neutral',
    mainFields: ['module', 'main'],
  });
  return Object.keys(r.metafile!.inputs).filter((f) => !f.startsWith('<'));
}

describe('this edition has no Firebase and no platform features', () => {
  it('no source file or dependency mentions Firebase or the commercial platform', () => {
    const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
    assert.ok(!/firebase/i.test(pkg));
    const hits = sources.filter((f) => /from ['"]firebase|firebase-admin|firebase-functions|httpsCallable|onSnapshot\(/.test(readFileSync(f, 'utf8')) && !rel(f).endsWith('boundaries.test.ts'));
    assert.deepEqual(hits.map(rel), []);
    for (const gone of ['functions', 'firestore.rules', 'firebase.json', 'src/platform', 'src/ui/site', 'src/ui/platform']) {
      assert.throws(() => statSync(join(ROOT, gone)), gone);
    }
  });
});

describe('the mock identity cannot reach the deployed files', () => {
  it('the production page and the server bundle never import preview code', async () => {
    for (const entry of ['src/main.tsx', 'apps-script/src/gas/entry.ts']) {
      const inputs = await inputsOf(entry);
      for (const f of inputs) {
        assert.ok(!f.includes('school/preview') && !f.includes('PreviewApp') && !f.includes('src/preview'), `${entry} imports ${f}`);
        assert.ok(!readFileSync(join(ROOT, f), 'utf8').includes('MB_PREVIEW_ONLY'), `${entry} reaches preview-only file ${f}`);
        assert.ok(!/fakes\.ts$|testKit|gasMock|harness/.test(f), `${entry} bundles test support ${f}`);
      }
    }
  });

  it('only the preview entry and the preview folder may carry the marker or import the fake server', () => {
    const allowed = new Set(['src/preview.tsx', 'src/ui/PreviewApp.tsx', 'src/school/boundaries.test.ts', 'apps-script/src/gas/codeGs.test.ts']);
    for (const f of sources) {
      const r = rel(f);
      if (r.startsWith('src/school/preview/') || allowed.has(r)) continue;
      const text = readFileSync(f, 'utf8');
      assert.ok(!text.includes('MB_PREVIEW_ONLY'), `${r} has the preview marker`);
      assert.ok(!/previewServer|createPreviewServer/.test(text), `${r} imports the fake server`);
    }
  });

  it('the server never reads an identity from the request, a property, a URL parameter or a flag', () => {
    const entry = readFileSync(join(ROOT, 'apps-script/src/gas/entry.ts'), 'utf8');
    const app = readFileSync(join(ROOT, 'apps-script/src/app.ts'), 'utf8');
    assert.ok(!/e\.parameter|PropertiesService[^;]*(mock|identity|email|role)/i.test(entry));
    assert.ok(/Session\.getActiveUser\(\)\.getEmail\(\)/.test(entry));
    assert.ok(!/args\.(email|role|uid)|a\.(email|role)\b.*caller|req\.(email|role)/.test(app.replace(/typeof a\.email/g, '')));
  });
});

describe('game rules stay pure', () => {
  it('src/game and the rules in apps-script/src/core do not import the UI, the sheets or Apps Script', () => {
    for (const f of sources.filter((p) => /^src\/game\/[^/]+\.ts$/.test(rel(p)) || /^apps-script\/src\/core\/[^/]+\.ts$/.test(rel(p)))) {
      if (/\.test\.ts$|harness|testBank|store\.ts$/.test(f)) continue;
      const text = readFileSync(f, 'utf8');
      assert.ok(!/from ['"][./]*(ui|battlefield|sheets|gas)\//.test(text), `${rel(f)} imports upward`);
      assert.ok(!/\b(SpreadsheetApp|LockService|CacheService|Session\.)/.test(text), `${rel(f)} touches Apps Script directly`);
      assert.ok(!/structuredClone|node:/.test(text), `${rel(f)} uses an API Apps Script does not provide`);
    }
  });
});
