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
const split = { ...later, beta:true, macFallback:{ ...dual.mac, version:dual.version, beta:dual.beta } };

test('Windows update guidance starts at 0.1.20 and preserves earlier beta and stable instructions', () => {
  for (const version of ['0.0.20', '0.1.9', '0.1.18', '0.1.19']) {
    assert.equal(fields({ ...split, version, macFallback:undefined }).upgrade,
      'v' + version + ' 베타는 자동으로 설치되지 않습니다.');
  }
  assert.equal(fields(later).upgrade,
    '앱 설정에서 업데이트 상태를 확인하세요. 준비된 업데이트는 핑퐁을 종료하면 설치됩니다.');
  for (const version of ['0.1.20', '0.1.100', '0.2.0', '1.0.0']) {
    for (const beta of [true, false]) {
      const next = { ...split, version, beta };
      const { upgrade } = fields(next);
      assert.match(upgrade, /0\.1\.20부터 베타 사용자는 새 베타와 정식판을, 정식판 사용자는 새 정식판만 자동으로 받습니다/);
      assert.match(upgrade, /‘핑퐁 종료’/);
      const page = render(render(template, split), next);
      assert(page.includes('data-pp="upgrade">' + upgrade + '</span>'));
      assert(!page.includes('베타는 자동으로 설치되지 않습니다.'));
      assert(page.includes('0.1.18-macos-arm64.zip'));
      assert.equal(render(page, next), page);
    }
  }
});

test('Windows-only release keeps the verified older Mac download and labels both versions', () => {
  const values = fields(split);
  assert.equal(values.mac, fields(dual).mac);
  assert.equal(values.installer, fields(later).installer);
  assert.equal(values.notes, fields(later).notes);
  assert.equal(values.channel, 'Windows · macOS 무료 베타');
  assert.equal(fields({...split, beta:false}).channel, 'Windows 정식 · macOS 베타');
  const page = render(render(template, dual), split);
  assert.equal(page, render(page, split));
  assert(page.includes('Windows v0.1.19 · macOS v0.1.18'));
  assert(page.includes('data-pp="mac" href="' + values.mac + '"') && page.includes('data-mac>'));
  assert(page.includes('data-pp="installer" href="' + values.installer + '"'));
  assert(!page.includes('0.1.19-macos') && !page.includes('0.1.18-windows'));
  const paired = render(page, { ...later, mac:dual.mac });
  assert(!paired.includes('0.1.18') && paired.includes('/download/v0.1.19/pingpong-0.1.19-macos-arm64.zip'));
});

test('malformed or ambiguous fallback cannot replace the previous static downloads', () => {
  const fallback = split.macFallback;
  for (const macFallback of [null, dual.mac, {...fallback, beta:0}, {...fallback, arch:'x64'},
    {...fallback, size:0}, {...fallback, url:'https://example.invalid'},
    ...['0.1.19', '0.0.0', '01.2.3', '1.2.65535', '1.2.3/../../foo', '1.2.3\n'].map(version => ({...fallback,version}))]) {
    assert.throws(() => render(template, {...split, macFallback}), /Invalid macOS/);
  }
  assert.throws(() => render(template, {...split, mac:dual.mac}), /Invalid macOS/);
});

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
