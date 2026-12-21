/* Chapter24 — progressive web app registration (separate from Firebase sync). */
(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js', {scope:'./'})
      .catch(error => console.warn('Chapter24 offline app setup:',error));
  }, {once:true});
})();
