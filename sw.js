'use strict';

const CACHE_NAME = 'waraq-shell-v62';
const APP_SHELL = [
  './',
  './index.html',
  './scientific-american.html',
  './repertory.html',
  './rich-enrichment.js?v=4',
  './sa.css?v=11',
  './sa.js?v=13',
  './rep.css?v=6',
  './rep.js?v=6',
  './manhal.html',
  './darah.html',
  './uloom.html',
  './faisalsci.html',
  './profile.html',
  './reader.css?v=45',
  './reader-v2.js?v=50',
  './profile.css?v=4',
  './profile.js?v=4',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './archive/qafilah/index.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches
        .keys()
        .then(keys =>
          Promise.all(
            keys
              .filter(k => (k.startsWith('sciam-') || k.startsWith('waraq-')) && k !== CACHE_NAME)
              .map(k => caches.delete(k))
          )
        )
    ])
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/mechanics/') || url.pathname.startsWith('/electricity/')) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
