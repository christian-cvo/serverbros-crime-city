// surface runtime errors for tooling: the scene hides them behind a black canvas
window.__errs = [];
window.addEventListener('error', (e) => {
  window.__errs.push(String(e.message || e.error) + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__errs.push('promise: ' + String(e.reason));
});
