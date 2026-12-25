// Keep private tools on the primary site. Public Pages work independently.
(() => {
  if (!location.hostname.endsWith('.github.io')) return;
  const page = document.currentScript.dataset.page;
  if (page !== 'archive' && page !== 'utilities') return;
  const id = page === 'archive' && /^#RACE-[0-9A-F]{16}$/.test(location.hash) ? location.hash : '';
  location.replace('https://death-race.simpleocean16.chatgpt.site/' + page + '/' + id);
})();
