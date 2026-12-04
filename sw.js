const CACHE_NAME = 'ladda-bay-v3';

const SHELL_ASSETS = [
    '/',
    '/css/style.css',
    '/js/config.js',
    '/js/app.js',
    '/js/vendor/hls.light.min.js',
    '/assets/icons/favicon.png',
    '/assets/background/poster.webp',
    '/assets/fonts/montserrat-400.woff2',
    '/assets/fonts/montserrat-500.woff2',
    '/assets/fonts/montserrat-600.woff2',
    '/assets/fonts/montserrat-700.woff2',
    '/assets/background/hls/master.m3u8',
    '/assets/background/hls/0/stream.m3u8',
    '/assets/background/hls/1/stream.m3u8'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(SHELL_ASSETS);
        }).then(function () {
            return self.skipWaiting();
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.map(function (key) {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                    return Promise.resolve();
                })
            );
        }).then(function () {
            return self.clients.claim();
        })
    );
});

function cacheFirst(request) {
    return caches.match(request).then(function (cached) {
        if (cached) {
            return cached;
        }
        return fetch(request).then(function (response) {
            if (response && response.status === 200 && response.type === 'basic') {
                const clone = response.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(request, clone);
                });
            }
            return response;
        });
    });
}

function staleWhileRevalidate(request) {
    return caches.match(request).then(function (cached) {
        const networkPromise = fetch(request).then(function (response) {
            if (response && response.status === 200 && response.type === 'basic') {
                const clone = response.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(request, clone);
                });
            }
            return response;
        }).catch(function () {
            return cached;
        });
        return cached || networkPromise;
    });
}

function networkFirst(request) {
    return fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
                cache.put(request, clone);
            });
        }
        return response;
    }).catch(function () {
        return caches.match(request).then(function (cached) {
            return cached || caches.match('/');
        });
    });
}

self.addEventListener('fetch', function (event) {
    const request = event.request;
    if (request.method !== 'GET') return;
    if (request.headers.has('range')) return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    const pathname = url.pathname;

    if (request.mode === 'navigate' || pathname === '/' || pathname.endsWith('.html')) {
        event.respondWith(networkFirst(request));
        return;
    }

    if (
        pathname.endsWith('.webp') ||
        pathname.endsWith('.png') ||
        pathname.endsWith('.woff2') ||
        pathname.endsWith('.ts')
    ) {
        event.respondWith(cacheFirst(request));
        return;
    }

    if (
        pathname.endsWith('.css') ||
        pathname.endsWith('.js') ||
        pathname.endsWith('.m3u8')
    ) {
        event.respondWith(staleWhileRevalidate(request));
    }
});
