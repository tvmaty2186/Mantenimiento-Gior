// Service worker del portal (ADR 125): muestra los avisos que llegan por Web Push y, al tocarlos, abre lo que avisan.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener('push', (evento) => {
  let datos = {};
  try {
    datos = evento.data ? evento.data.json() : {};
  } catch {
    datos = { titulo: evento.data ? evento.data.text() : '' };
  }
  const titulo = datos.titulo || 'Mantenimiento Gior';
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: datos.cuerpo || '',
      tag: datos.etiqueta || undefined,
      renotify: !!datos.etiqueta,
      lang: 'es-AR',
      data: { url: typeof datos.url === 'string' && datos.url.startsWith('/') ? datos.url : '/' },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = new URL(evento.notification.data?.url || '/', self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (new URL(v.url).origin === self.location.origin && 'focus' in v) {
          v.navigate(url);
          return v.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
