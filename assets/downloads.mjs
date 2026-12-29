// Only read a small settings file from the same public release repository.
// URLs always use the fixed repository and the updater's exact file convention.
const repo = 'soomin-kevin-sung/pingpong-releases';
export const feed = 'https://raw.githubusercontent.com/' + repo + '/master/.github/download.json';
const releases = 'https://github.com/' + repo + '/releases/';

function validVersion(version) {
  return typeof version === 'string' && version === version.trim() &&
    /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(version) &&
    version.split('.').every(n => Number(n) < 65535) && version !== '0.0.0';
}

function windowsUpgrade(version, beta) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (major > 0 || minor > 1 || (minor === 1 && patch >= 20)) {
    return '0.1.20부터 베타 사용자는 새 베타와 정식판을, 정식판 사용자는 새 정식판만 자동으로 받습니다. ' +
      '앱 메뉴에서 ‘핑퐁 종료’를 선택하면 준비된 업데이트가 설치됩니다.';
  }
  return beta ? 'v' + version + ' 베타는 자동으로 설치되지 않습니다.' :
    '앱 설정에서 업데이트 상태를 확인하세요. 준비된 업데이트는 핑퐁을 종료하면 설치됩니다.';
}

export function fields({version, beta, size, published, mac, macFallback}) {
  if (!validVersion(version) || typeof beta !== 'boolean' ||
      !Number.isSafeInteger(size) || size <= 0 || size > 256 * 1024 * 1024 ||
      typeof published !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(published) ||
      !Number.isFinite(Date.parse(published))) {
    throw new Error('Invalid release information');
  }
  const split = macFallback !== undefined;
  const apple = split ? macFallback : mac;
  if (split && (mac !== undefined || !macFallback || !validVersion(macFallback.version) ||
      macFallback.version === version || typeof macFallback.beta !== 'boolean')) {
    throw new Error('Invalid macOS fallback');
  }
  if (apple !== undefined && (!apple || apple.arch !== 'arm64' || !Number.isSafeInteger(apple.size) ||
      apple.size <= 0 || apple.size > 256 * 1024 * 1024 || Object.keys(apple).length !== (split ? 4 : 2))) {
    throw new Error('Invalid macOS release information');
  }
  const macVersion = split ? macFallback.version : version;
  const channel = split && macFallback.beta !== beta
    ? (beta ? 'Windows 베타 · macOS 정식' : 'Windows 정식 · macOS 베타')
    : (apple ? 'Windows · macOS' : 'Windows용') + (beta ? ' 무료 베타' : ' 정식 버전');
  return {
    channel,
    mac: apple ? releases + 'download/v' + macVersion + '/pingpong-' + macVersion + '-macos-arm64.zip' : '',
    macSize: apple ? (apple.size / 1048576).toFixed(1) + ' MB' : '',
    version: split ? 'Windows v' + version + ' · macOS v' + macVersion : 'v' + version,
    size: (size / 1048576).toFixed(1) + ' MB',
    installer: releases + 'download/v' + version + '/pingpong-' + version + '-windows-x64-setup.exe',
    notes: releases + 'tag/v' + version,
    upgrade: windowsUpgrade(version, beta)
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
