import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { injectData, DATA_PLACEHOLDER } from '../scripts/lib/render.mjs';

test('injectData substitutes the placeholder and escapes closing tags', () => {
  const out = injectData(`<script id="d">${DATA_PLACEHOLDER}</script>`, { name: '</script><b>' });
  assert.ok(!out.includes(DATA_PLACEHOLDER));
  assert.ok(!out.includes('</script><b>'));
  assert.ok(out.includes('\\u003c/script>'));
  assert.ok(out.includes('"name"'));
});

test('injectData keeps dollar signs intact', () => {
  const out = injectData(`x${DATA_PLACEHOLDER}y`, { note: '$& $1 $$' });
  assert.ok(out.includes('$& $1 $$'));
});

test('injectData rejects templates without a placeholder', () => {
  assert.throws(() => injectData('<html></html>', {}));
});

test('the bundled template has the placeholder and no external scripts', () => {
  const template = fs.readFileSync(
    fileURLToPath(new URL('../assets/template.html', import.meta.url)),
    'utf8',
  );
  assert.ok(template.includes(DATA_PLACEHOLDER));
  assert.ok(!/<script[^>]+src=/i.test(template), 'template must not load external scripts');
  const remote = [...template.matchAll(/(?:href|src)=["'](https?:\/\/[^"']+)/gi)].map((m) => m[1]);
  for (const url of remote) {
    assert.match(url, /^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/, `unexpected remote resource: ${url}`);
  }
});
