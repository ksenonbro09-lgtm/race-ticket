// Preserve existing Pages bookmarks as entry points to the Death Race site.
(() => {
  if (!location.hostname.endsWith('.github.io')) return;
  const page = document.currentScript.dataset.page;
  const id = page === 'archive' && /^#RACE-[0-9A-F]{16}$/.test(location.hash) ? location.hash : '';
  location.replace('https://death-race.simpleocean16.chatgpt.site/' + page + '/' + id);
})();
