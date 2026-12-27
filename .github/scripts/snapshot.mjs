import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fields, feed } from '../../assets/downloads.mjs';

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const page = 'products/pingpong/index.html';
  const response = await fetch(feed, {redirect:'error', signal:AbortSignal.timeout(20000)});
  assert.equal(response.status, 200, 'Cannot read release data');
  const data = await response.json();
  const before = readFileSync(page, 'utf8');
  const after = render(before, data);
  if (after !== before) writeFileSync(page, after);
  console.log('Verified site snapshot', data.version, data.beta ? 'beta' : 'regular');
}

export function render(html, data) {
  const values = fields(data);
  const previous = html.match(/<main [^>]*data-published="([^"]+)"/);
  assert(previous && previous[1] <= data.published, 'Refuse missing or older release data');
  const counts = {installer:1, mac:1, macSize:1, macNotice:1, notes:2, channel:1, size:1, version:1, upgrade:1};
  const result = html.replace(previous[0], previous[0].replace(previous[1], data.published))
    .replace(/data-pp="mac" (?:hidden|href="[^"]*")>/g, () => {
      --counts.mac;
      return 'data-pp="mac" ' + (values.mac ? 'href="' + values.mac + '">' : 'hidden>');
    })
    .replace(/data-mac(?: hidden)?>/g, () => {
      --counts.macNotice;
      return values.mac ? 'data-mac>' : 'data-mac hidden>';
    })
    .replace(/(data-pp="(installer|notes)" href=")[^"]*/g, update)
    .replace(/(data-pp="(channel|size|macSize|version|upgrade)">)[^<]*/g, update);
  function update(_, prefix, key) {
    --counts[key];
    return prefix + values[key];
  }
  for (const [key,count] of Object.entries(counts)) assert.equal(count, 0, 'Unexpected binding count: ' + key);
  return result;
}
