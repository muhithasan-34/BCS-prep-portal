// Runs before the page is painted, so a saved dark theme never flashes white first.
(function () {
  var root = document.documentElement, theme = null, lang = null;
  try { theme = localStorage.getItem('theme'); lang = localStorage.getItem('lang'); } catch (e) { /* storage blocked: use defaults */ }
  if (theme !== 'light' && theme !== 'dark') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.theme = theme;
  root.lang = lang === 'en' ? 'en' : 'bn';
})();
