import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fields } from '../../assets/downloads.mjs';
import { render } from './snapshot.mjs';

const template = readFileSync(new URL('../../products/pingpong/index.html', import.meta.url), 'utf8')
  .replace(/data-published="[^"]*"/, 'data-published="2026-01-01T00:00:00Z"');
const first = { version:'0.1.17', published:'2026-01-02T12:00:00Z', beta:true, size:18000000 };
const dual = { ...first, version:'0.1.18', published:'2026-01-03T12:00:00Z',
  mac:{ arch:'arm64', size:24117248 } };
const later = { ...first, version:'0.1.19', published:'2026-01-04T12:00:00Z', beta:false };

test('verified snapshots add and remove the optional Mac button and notice as a unit', () => {
  const windows = render(template, first);
  assert(windows.includes('data-pp="mac" hidden>') && windows.includes('data-mac hidden>'));
  const both = render(windows, dual);
  assert.equal(render(both, dual), both);
  assert(both.includes('data-mac>') && both.includes('data-pp="macSize">23.0 MB'));
  assert(both.includes('data-pp="installer" href="' + fields(dual).installer + '"'));
  assert(both.includes('data-pp="mac" href="' + fields(dual).mac + '"'));
  assert(both.includes('/download/v0.1.18/pingpong-0.1.18-macos-arm64.zip'));
  assert.equal(both.match(/\/tag\/v0\.1\.18"/g)?.length, 2);
  assert(!both.includes('0.1.17'));
  const next = render(both, later);
  assert.equal(next, render(windows, later));
  assert(!next.includes('.zip') && !next.includes('0.1.18') && !next.includes('23.0 MB'));
  assert(next.includes('Windows용 정식 버전'));
});

test('invalid or stale input and damaged templates cannot overwrite the last snapshot', () => {
  const both = render(template, dual);
  assert.throws(() => render(both, first), /older release/);
  for (const mac of [null, { ...dual.mac, size:0 }, { ...dual.mac, arch:'x64' },
    { ...dual.mac, size:268435457 }, { ...dual.mac, url:'https://example.invalid/' }]) {
    assert.throws(() => render(template, { ...dual, mac }), /Invalid macOS/);
  }
  for (const key of ['mac', 'macSize', 'installer', 'notes']) {
    assert.throws(() => render(template.replace('data-pp="' + key + '"', ''), dual), /binding count/);
  }
});
