/* =========================================================
   alertas.js — Sistema de alarmas y notificaciones
   ---------------------------------------------------------
   Cada aviso se guarda en una lista. Según los ajustes del
   usuario, además suena una alarma y aparece una notificación
   en el teléfono.
   ========================================================= */

// Tipos de alerta que el usuario puede activar o desactivar
const TIPOS_ALERTA = {
  publicacion: 'Publicaciones listas o con error',
  interes: 'Nuevos interesados',
  busqueda: 'Coincidencias de búsquedas guardadas',
  precio: 'Cambios de precio',
  venta: 'Retiro por venta',
  contenido: 'Contenido publicado y metas de vistas'
};

// Alertas creadas desde el último repaso (app.js las muestra)
const alertasPendientes = [];

function ajustesPorDefecto() {
  const tipos = {};
  Object.keys(TIPOS_ALERTA).forEach(t => { tipos[t] = true; });
  return { tipos, sonido: true, telefono: false };
}

function leerAjustes(usuarioId) {
  const base = ajustesPorDefecto();
  const guardados = leer('ajustes_' + usuarioId, null);
  if (!guardados) return base;
  // Los tipos nuevos (por ejemplo «contenido») vienen activados
  return { ...base, ...guardados, tipos: { ...base.tipos, ...guardados.tipos } };
}

function guardarAjustes(usuarioId, ajustes) {
  guardar('ajustes_' + usuarioId, ajustes);
}

/**
 * Crea una alerta si ese tipo está activado.
 * enlace = pantalla que se abre al tocarla: { pantalla, datos }.
 */
function agregarAlerta(usuarioId, tipo, texto, enlace = null) {
  if (!leerAjustes(usuarioId).tipos[tipo]) return null;
  const alerta = { id: nuevoId('a'), usuarioId, tipo, texto, enlace, fecha: Date.now(), leida: false };
  const alertas = leer('alertas', []);
  alertas.unshift(alerta);
  guardar('alertas', alertas.slice(0, 200)); // se guardan las últimas 200
  alertasPendientes.push(alerta);
  return alerta;
}

function alertasDe(usuarioId) {
  return leer('alertas', []).filter(a => a.usuarioId === usuarioId);
}

function alertasSinLeer(usuarioId) {
  return alertasDe(usuarioId).filter(a => !a.leida).length;
}

function marcarAlertasLeidas(usuarioId) {
  guardar('alertas', leer('alertas', []).map(a => (a.usuarioId === usuarioId ? { ...a, leida: true } : a)));
}

/** Devuelve las alertas nuevas y vacía la lista de pendientes. */
function tomarAlertasPendientes() {
  return alertasPendientes.splice(0, alertasPendientes.length);
}

/* ---------- Sonido de alarma ---------- */
let contextoAudio = null;

/**
 * Hace sonar dos tonos cortos con la Web Audio API.
 * Los navegadores solo permiten sonido después de que la
 * persona tocó la pantalla al menos una vez.
 */
function sonarAlarma() {
  try {
    contextoAudio = contextoAudio || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((retraso, i) => {
      const oscilador = contextoAudio.createOscillator();
      const volumen = contextoAudio.createGain();
      oscilador.frequency.value = i === 0 ? 880 : 1175; // notas La y Re
      volumen.gain.setValueAtTime(0.15, contextoAudio.currentTime + retraso);
      volumen.gain.exponentialRampToValueAtTime(0.001, contextoAudio.currentTime + retraso + 0.15);
      oscilador.connect(volumen).connect(contextoAudio.destination);
      oscilador.start(contextoAudio.currentTime + retraso);
      oscilador.stop(contextoAudio.currentTime + retraso + 0.16);
    });
  } catch (error) { /* este navegador no permite sonido */ }
}

/* ---------- Notificaciones del teléfono ---------- */

/** Pide permiso para mostrar notificaciones. Devuelve true si lo dieron. */
async function pedirPermisoNotificaciones() {
  try {
    if (!('Notification' in window)) return false;
    const respuesta = await Notification.requestPermission();
    return respuesta === 'granted';
  } catch (error) {
    return false;
  }
}

/** Muestra una notificación del sistema (fuera de la app). */
function notificarTelefono(texto) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opciones = { body: texto, icon: 'img/icono-192.png', badge: 'img/icono-192.png' };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then(registro => registro.showNotification('RavLoz', opciones));
    } else {
      new Notification('RavLoz', opciones);
    }
  } catch (error) { /* sin notificaciones en este navegador */ }
}
