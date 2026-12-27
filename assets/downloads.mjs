// Only read a small settings file from the same public release repository.
// URLs always use the fixed repository and the updater's exact file convention.
const repo = 'soomin-kevin-sung/pingpong-releases';
export const feed = 'https://raw.githubusercontent.com/' + repo + '/master/.github/download.json';
const releases = 'https://github.com/' + repo + '/releases/';

export function fields({version, beta, size, published, mac}) {
  if (typeof version !== 'string' || version !== version.trim() ||
      !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(version) ||
      version.split('.').some(n => Number(n) >= 65535) || version === '0.0.0' ||
      typeof beta !== 'boolean' || !Number.isSafeInteger(size) || size <= 0 || size > 256 * 1024 * 1024 ||
      typeof published !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(published) ||
      !Number.isFinite(Date.parse(published))) {
    throw new Error('Invalid release information');
  }
  if (mac !== undefined && (!mac || mac.arch !== 'arm64' || !Number.isSafeInteger(mac.size) ||
      mac.size <= 0 || mac.size > 256 * 1024 * 1024 || Object.keys(mac).length !== 2)) {
    throw new Error('Invalid macOS release information');
  }
  return {
    channel: (mac ? 'Windows · macOS' : 'Windows용') + (beta ? ' 무료 베타' : ' 정식 버전'),
    mac: mac ? releases + 'download/v' + version + '/pingpong-' + version + '-macos-arm64.zip' : '',
    macSize: mac ? (mac.size / 1048576).toFixed(1) + ' MB' : '',
    version: 'v' + version,
    size: (size / 1048576).toFixed(1) + ' MB',
    installer: releases + 'download/v' + version + '/pingpong-' + version + '-windows-x64-setup.exe',
    notes: releases + 'tag/v' + version,
    upgrade: beta ? 'v' + version + ' 베타는 자동으로 설치되지 않습니다.' :
      '앱 설정에서 업데이트 상태를 확인하세요. 준비된 업데이트는 핑퐁을 종료하면 설치됩니다.'
  };
}

export async function refresh() {
  const response = await fetch(feed, { credentials:'omit', referrerPolicy:'no-referrer',
    redirect:'error', cache:'no-cache', signal:AbortSignal.timeout(3500) });
  if (!response.ok) return;
  const data = await response.json();
  const values = fields(data);
  const root = document.querySelector('main[data-published]');
  if (!root || root.dataset.published > data.published) return;
  for (const el of root.querySelectorAll('[data-pp]')) {
    const key = el.dataset.pp;
    if (!Object.hasOwn(values, key)) continue;
    if (key === 'mac') {
      el.hidden = !values.mac;
      if (values.mac) el.href = values.mac;
      else el.removeAttribute('href');
    } else if (key === 'installer' || key === 'notes') el.href = values[key];
    else el.textContent = values[key];
  }
  for (const el of root.querySelectorAll('[data-mac]')) el.hidden = !values.mac;
  root.dataset.published = data.published;
}
