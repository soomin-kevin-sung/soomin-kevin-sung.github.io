(() => {
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try { preference = localStorage.getItem('pingpong-theme'); } catch {}
  function render() {
    const dark = preference === 'dark' || (preference !== 'light' && system.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const switcher = document.querySelector('.theme');
    if (!switcher) return;
    const label = dark ? '라이트 모드로 전환' : '다크 모드로 전환';
    switcher.setAttribute('aria-label', label);
    switcher.title = label;
  }
  render();
  document.addEventListener('DOMContentLoaded', () => {
    const switcher = document.querySelector('.theme');
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      // Keep the verified static links usable offline or when the feed is blocked.
      import('./downloads.mjs').then(module => module.refresh()).catch(() => {});
    }
    switcher.hidden = false;
    switcher.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('pingpong-theme', preference); } catch {}
      render();
    });
    render();
  });
  system.addEventListener('change', render);
})();
