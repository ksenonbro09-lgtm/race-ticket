// Run before the first panel is parsed. If either asset fails, the page stays usable.
(() => {
  const root = document.documentElement;
  const main = document.querySelector('main');
  const start = document.querySelector('.reveal-start');
  if (!main || !start || getComputedStyle(start).position !== 'fixed') return;

  const ticket = main.hasAttribute('data-ticket');
  function skipIntro() {
    if (ticket) {
      try {
        if (/^RACE-[0-9A-F]{16}-sent$/.test(sessionStorage.getItem('race-ticket:v1'))) return true;
      } catch { /* Storage can be disabled. */ }
    }
    const navigation = performance.getEntriesByType('navigation')[0]?.type;
    if (navigation === 'back_forward') return true;
    if (navigation === 'reload' || !document.referrer) return false;
    const from = new URL(document.referrer);
    if (!ticket && from.origin === 'https://race-stalzone-ticket.simpleocean16.chatgpt.site') return true;
    const other = new URL(ticket ? 'join/' : '../', location.href);
    return from.origin === other.origin && [other.pathname, other.pathname + 'index.html'].includes(from.pathname);
  }

  document.addEventListener('DOMContentLoaded', () => {
    for (const panel of main.querySelectorAll('.panel, .apply')) {
      const haze = document.createElement('span');
      haze.className = 'panel-haze';
      haze.setAttribute('aria-hidden', 'true');
      panel.append(haze);
    }
  }, { once: true });

  let active;
  document.addEventListener('pointerdown', event => {
    const next = event.pointerType === 'mouse' ? null : event.target.closest('.panel, .apply, .complaint');
    if (active === next) return;
    active?.classList.remove('is-active');
    next?.classList.add('is-active');
    active = next;
  });

  root.classList.add('panels-ready');
  if (skipIntro()) return;

  const content = document.querySelectorAll('body > header, body > main');
  function openOnKey(event) {
    if (event.target !== document.body || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    start.click();
  }

  start.addEventListener('click', () => {
    document.removeEventListener('keydown', openOnKey);
    root.classList.remove('panels-intro');
    start.disabled = true;
    start.inert = true;
    content.forEach(element => { element.inert = false; });
  }, { once: true });

  root.classList.add('panels-intro');
  start.hidden = false;
  content.forEach(element => { element.inert = true; });
  document.addEventListener('keydown', openOnKey);
})();
