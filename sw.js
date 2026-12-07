'use strict';

const CACHE_NAME = 'waraq-shell-v8';
const APP_SHELL = [
  './',
  './index.html',
  './arabia.html',
  './faisal.html',
  './faisalsci.html',
  './qafilah.html',
  './manhal.html',
  './buhuth.html',
  './darah.html',
  './uloom.html',
  './reader.css?v=16',
  './reader-v2.js?v=16',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './archive/marifa.json'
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
  if (url.pathname.startsWith('/api/')) return;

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
