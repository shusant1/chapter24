/* Chapter24 app shell. Only caches static files from this GitHub Pages origin.
 * Network-first: new website deployments are used immediately when online.
 * Firebase records, Google sign-in and API calls are never cached here.
 * To update this cache in a future deployment, increment CACHE_VERSION. */
'use strict';
const CACHE_VERSION = 'chapter24-app-v2';
const PRECACHE = [
  "./analytics.html",
  "./assets/icons/chapter24-192.png",
  "./assets/icons/chapter24-512.png",
  "./assets/icons/chapter24-maskable-512.png",
  "./assets/images/background-cosmic.webp",
  "./assets/images/background-observatory.webp",
  "./assets/images/blur-grain.png",
  "./assets/images/dune-grain.png",
  "./assets/images/favicon.svg",
  "./assets/images/logo.svg",
  "./assets/images/titanium-dune.svg",
  "./chapter.html",
  "./focus.html",
  "./index.html",
  "./manifest.webmanifest",
  "./notes.html",
  "./pages/analytics/analytics-tabs.js",
  "./pages/analytics/analytics.js",
  "./pages/analytics/growth-projection.css",
  "./pages/analytics/warm-kinetic.css",
  "./pages/analytics/warm-kinetic.js",
  "./pages/analytics/weekly-balance.css",
  "./pages/calendar/calendar-kinetic.css",
  "./pages/calendar/calendar-kinetic.js",
  "./pages/calendar/capacity-planning.css",
  "./pages/calendar/chapter24-navy.css",
  "./pages/calendar/coming-time-simple.css",
  "./pages/calendar/coming-time-stone.css",
  "./pages/calendar/script.js",
  "./pages/calendar/titanium-dune.css",
  "./pages/calendar/titanium-dune.js",
  "./pages/calendar/weekly-atmosphere.css",
  "./pages/calendar/weekly-atmosphere.js",
  "./pages/calendar/weekly-planner.css",
  "./pages/calendar/weekly-planner.js",
  "./pages/calendar/weekly-weather.css",
  "./pages/calendar/weekly-weather.js",
  "./pages/chapter/chapter-preview.js",
  "./pages/chapter/chapter.css",
  "./pages/chapter/chapter.js",
  "./pages/focus/focus.css",
  "./pages/focus/focus.js",
  "./pages/notes/notes.css",
  "./pages/notes/notes.js",
  "./pages/today/today-layout.css",
  "./pages/today/today.css",
  "./pages/today/today.js",
  "./shared/chapter24-brand.css",
  "./shared/chapter24-mobile.css",
  "./shared/chapter24-mobile.js",
  "./shared/chapter24-firebase-config.js",
  "./shared/chapter24-pwa.js",
  "./shared/chapter24-sync.css",
  "./shared/chapter24-sync.js",
  "./shared/page-backgrounds.css",
  "./shared/project30-alerts.js",
  "./shared/project30-bridge.js",
  "./shared/project30-controls.css",
  "./shared/project30-controls.js",
  "./shared/project30-data.js",
  "./shared/project30-focus.js",
  "./shared/project30-nav-colors.css",
  "./shared/project30-notes.js",
  "./shared/project30-quick-capture.css",
  "./shared/project30-quick-capture.js",
  "./shared/project30-week.js",
  "./shared/shared.js",
  "./shared/styles.css",
  "./shared/theme-variants.js",
  "./shared/world.js",
  "./today.html"
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_VERSION)
    .then(cache => cache.addAll(PRECACHE))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(names => Promise.all(names.filter(name => name.startsWith('chapter24-app-') && name !== CACHE_VERSION).map(name => caches.delete(name)))),
    self.clients.claim()
  ]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if(request.method !== 'GET') return;
  const url = new URL(request.url);
  if(url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./',self.registration.scope).pathname)) return;
  // Dynamic live sync is never routed through this service worker.
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if(response.ok && response.type === 'basic') {
        try {
          const cache = await caches.open(CACHE_VERSION);
          await cache.put(request,response.clone());
        } catch (_) { /* Cache limitations should never break online loading. */ }
      }
      return response;
    } catch(error) {
      const cache=await caches.open(CACHE_VERSION);
      const local=await cache.match(request,{ignoreSearch:true});
      if(local) return local;
      if(request.mode === 'navigate') {
        const fallback=await cache.match(new URL('./index.html',self.registration.scope).href);
        if(fallback)return fallback;
      }
      throw error;
    }
  })());
});
