// Primero la red; sin conexión, la última copia guardada de los archivos propios
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
    e.respondWith(caches.open('rutas-v1').then(async c => {
        try {
            const r = await fetch(e.request);
            if (r.ok) c.put(e.request, r.clone());
            return r;
        } catch {
            return (await c.match(e.request)) || Response.error();
        }
    }));
});
