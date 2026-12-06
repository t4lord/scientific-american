'use strict';

const CACHE_NAME = 'sciam-shell-v11';
const APP_SHELL = [
  './',
  './index.html',
  './french.html',
  './reader.css?v=10',
  './reader-v2.js?v=10',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './archive/science.json',
  './archive/french.json',
  './archive/science.webp',
  './archive/french/page1.webp',
  './archive/french/page2.webp',
  './archive/french/page3.webp'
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
          Promise.all(keys.filter(k => k.startsWith('sciam-') && k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    ])
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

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
