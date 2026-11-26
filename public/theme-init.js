// Applies the saved theme before first paint, so the page doesn't flash.
// Kept as a separate file (not inline) so the server's CSP can be script-src 'self'.
try {
  var s = JSON.parse(localStorage.getItem('swcgen') || '{}');
  var t = s && s.state && s.state.settings && s.state.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch (e) {}
