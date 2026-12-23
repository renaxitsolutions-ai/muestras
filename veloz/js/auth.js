/* =========================================================
   auth.js — Cuentas de usuario
   ---------------------------------------------------------
   Registro, inicio de sesión, cierre de sesión y eliminación
   de cuenta. La contraseña nunca se guarda tal cual: se guarda
   un "hash", un código que se calcula a partir de ella y que
   no permite recuperarla.

   En una versión con servidor se usaría un servicio de
   autenticación (por ejemplo Firebase Auth).
   ========================================================= */

/**
 * Convierte correo + contraseña en un código (hash).
 * Usa el algoritmo cyrb53: mezcla cada letra con operaciones
 * matemáticas. La misma entrada siempre da el mismo código.
 */
function hashClave(correo, clave) {
  const texto = 'ravloz:' + correo.toLowerCase() + ':' + clave;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const letra = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ letra, 2654435761);
    h2 = Math.imul(h2 ^ letra, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function leerUsuarios() {
  return leer('usuarios', []);
}

/** Devuelve el usuario con la sesión abierta, o null. */
function usuarioActual() {
  const id = leer('sesion', null);
  return leerUsuarios().find(u => u.id === id) || null;
}

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Crea una cuenta nueva y abre la sesión.
 * Devuelve { ok: true } o { ok: false, error: 'mensaje' }.
 */
function registrar({ nombre, correo, clave, sector }) {
  nombre = nombre.trim();
  correo = correo.trim().toLowerCase();

  if (nombre.length < 2) return { ok: false, error: 'Escribe tu nombre.' };
  if (!FORMATO_CORREO.test(correo)) return { ok: false, error: 'Revisa el correo: debe tener la forma nombre@correo.com.' };
  if (clave.length < 6) return { ok: false, error: 'La contraseña necesita al menos 6 caracteres.' };
  if (!SECTORES[sector]) return { ok: false, error: 'Elige tu sector para calcular distancias.' };

  const usuarios = leerUsuarios();
  if (usuarios.some(u => u.correo === correo)) {
    return { ok: false, error: 'Ya existe una cuenta con ese correo. Inicia sesión.' };
  }

  const usuario = { id: nuevoId('u'), nombre, correo, sector, claveHash: hashClave(correo, clave), creado: Date.now() };
  usuarios.push(usuario);
  guardar('usuarios', usuarios);
  guardar('sesion', usuario.id);
  return { ok: true };
}

/** Inicia sesión si el correo y la contraseña coinciden. */
function iniciarSesion(correo, clave) {
  correo = correo.trim().toLowerCase();
  const usuario = leerUsuarios().find(u => u.correo === correo);
  if (!usuario || usuario.claveHash !== hashClave(correo, clave)) {
    return { ok: false, error: 'El correo o la contraseña no coinciden.' };
  }
  guardar('sesion', usuario.id);
  return { ok: true };
}

function cerrarSesion() {
  guardar('sesion', null);
}

/** Cambia datos del usuario actual (por ejemplo, su sector). */
function actualizarUsuario(cambios) {
  const actual = usuarioActual();
  if (!actual) return;
  guardar('usuarios', leerUsuarios().map(u => (u.id === actual.id ? { ...u, ...cambios } : u)));
}

/**
 * Elimina la cuenta actual con sus publicaciones, búsquedas,
 * alertas y ajustes. Google Play exige que las apps con
 * registro permitan hacerlo desde la app.
 */
function eliminarCuenta() {
  const actual = usuarioActual();
  if (!actual) return;
  const deOtro = item => item.usuarioId !== actual.id;
  guardar('usuarios', leerUsuarios().filter(u => u.id !== actual.id));
  guardar('publicaciones', leer('publicaciones', []).filter(deOtro));
  guardar('busquedas', leer('busquedas', []).filter(deOtro));
  guardar('contenidos', leer('contenidos', []).filter(deOtro));
  guardar('alertas', leer('alertas', []).filter(deOtro));
  guardar('ajustes_' + actual.id, null);
  cerrarSesion();
}
