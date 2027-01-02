/* =========================================================
   sw.js — Service worker
   ---------------------------------------------------------
   Guarda una copia de los archivos de la app en el celular.
   Así RavLoz abre aunque no haya internet, algo que Google
   exige para publicar una app web en la Play Store.
   Si cambias algún archivo, sube el número de CACHE.
   ========================================================= */

const CACHE = 'ravloz-v3';
const ARCHIVOS = [
  './',
  'index.html',
  'privacidad.html',
  'css/estilos.css',
  'js/datos.js',
  'js/auth.js',
  'js/alertas.js',
  'js/publicaciones.js',
  'js/busqueda.js',
  'js/contenido.js',
  'js/app.js',
  'manifest.json',
  'img/icono-192.png',
  'img/icono-512.png'
];

// 1. Al instalarse: descarga y guarda los archivos
self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

// 2. Al activarse: borra copias de versiones viejas
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then(claves =>
      Promise.all(claves.filter(c => c !== CACHE).map(c => caches.delete(c))))
  );
  self.clients.claim();
});

// Al tocar una notificación del teléfono, se abre RavLoz
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(self.clients.openWindow('./'));
});

// 3. En cada petición: usa la copia guardada; si no hay, va a internet
self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    caches.match(evento.request).then(guardado =>
      guardado || fetch(evento.request).catch(() => {
        // Sin internet: las páginas abren la app guardada
        if (evento.request.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      }))
  );
});
