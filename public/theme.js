// Sets the saved theme before the first paint, so there is no flash. A file, not an inline script:
// the page's security policy allows no inline scripts.
try {
  var t = JSON.parse(localStorage.getItem('dev-theme') || '"system"')
  var dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  if (dark) document.documentElement.classList.add('dark')
  var c = localStorage.getItem('dev-contrast')
  if (c === 'true' || (c === null && matchMedia('(prefers-contrast: more)').matches)) document.documentElement.classList.add('high-contrast')
} catch (e) { /* storage is blocked: the light theme is fine */ }
