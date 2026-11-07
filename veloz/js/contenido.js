/* =========================================================
   contenido.js — Contenido con IA en varias apps a la vez
   ---------------------------------------------------------
   1. La persona escribe una idea (y si quiere, precio y foto).
   2. La IA escribe una versión distinta para cada red:
      cada app tiene su estilo y su largo.
      En esta demostración los textos salen de plantillas que
      corren dentro del teléfono; en la versión real se le
      pedirían a un modelo de IA.
   3. Se publica en todas a la vez (mismos estados que las ventas).
   4. Se cuentan las vistas de cada red y se calcula el cobro
      por resultados: RD$ 25 por cada 1,000 vistas.

   Estados por red:
   listo → cola → publicando → publicado (o error)
   ========================================================= */

const REDES = [
  { id: 'instagram', nombre: 'Instagram', sigla: 'IG', formato: 'Reel o post', conexion: 'API oficial', requiereFoto: true, tope: 4200 },
  { id: 'tiktok', nombre: 'TikTok', sigla: 'TT', formato: 'Video corto', conexion: 'API oficial, con aprobación de TikTok', requiereFoto: true, tope: 9800 },
  { id: 'facebook', nombre: 'Facebook', sigla: 'FB', formato: 'Publicación de página', conexion: 'API oficial', tope: 2600 },
  { id: 'youtube', nombre: 'YouTube Shorts', sigla: 'YT', formato: 'Short', conexion: 'API oficial', requiereFoto: true, tope: 3400 },
  { id: 'whatsapp', nombre: 'Estados de WhatsApp', sigla: 'WA', formato: 'Estado', conexion: 'Asistida', tope: 450 }
];

const ESTADOS_RED = { listo: 'Listo', cola: 'En cola', publicando: 'Publicando…', publicado: 'Publicado', error: 'Error' };
const OBJETIVOS = { vender: 'Vender', conocer: 'Dar a conocer', informar: 'Informar' };
const TONOS = { cercano: 'Cercano', profesional: 'Profesional', divertido: 'Divertido' };

// Cobro por resultados (precios propuestos)
const COBRO = { porMil: 25, gratisPorMes: 1000, topeMes: 1500 };
const HITOS_VISTAS = [1000, 5000, 10000, 25000, 50000];

function buscarRed(id) { return REDES.find(r => r.id === id); }
function leerContenidos() { return leer('contenidos', []); }
function buscarContenido(id) { return leerContenidos().find(c => c.id === id); }
function contenidosDe(usuarioId) {
  return leerContenidos().filter(c => c.usuarioId === usuarioId).sort((a, b) => b.creado - a.creado);
}
function guardarContenido(cambiado) {
  return guardar('contenidos', leerContenidos().map(c => (c.id === cambiado.id ? cambiado : c)));
}

/* ---------- La IA que escribe (plantillas en esta demo) ---------- */

const PALABRAS_VACIAS = new Set('para como con sin por los las una unos unas del que este esta estos estas todo toda todos todas muy mas más hay tiene tenemos nuevo nueva nuevos nuevas llegaron llego llegó cada hasta desde entre sobre'.split(' '));

function sinAcentos(texto) { return texto.normalize('NFD').replace(/[̀-ͯ]/g, ''); }

/** Etiquetas (#) a partir de las palabras importantes de la idea. */
function etiquetasDe(c, cuantas) {
  const vistas = new Set();
  const palabras = sinAcentos(`${c.producto} ${c.idea}`).toLowerCase().match(/[a-zñ0-9]{4,}/g) || [];
  // Sin repetir palabras ni plurales de una ya elegida (alternador / alternadores)
  const propias = palabras.filter(p => !PALABRAS_VACIAS.has(p) && !/^\d+$/.test(p) && ![...vistas].some(v => p.startsWith(v) || v.startsWith(p)) && vistas.add(p));
  const locales = ['RD', 'SantoDomingo', sinAcentos(c.sector || '').replace(/\s+/g, '')].filter(Boolean);
  return [...propias.slice(0, cuantas).map(p => p[0].toUpperCase() + p.slice(1)), ...locales].map(p => '#' + p);
}

function recortar(texto, largo) {
  return texto.length <= largo ? texto : texto.slice(0, largo - 1).replace(/\s+\S*$/, '') + '…';
}

/** Escribe un texto distinto para cada red. «version» cambia las frases. */
function generarTextos(c) {
  const v = c.version || 0;
  const elige = lista => lista[v % lista.length];
  const tema = c.producto || recortar(c.idea, 60);
  const idea = c.idea.replace(/\s+/g, ' ').trim().replace(/[.]$/, '');
  const precio = c.precio ? dinero(c.precio) : '';

  const apertura = {
    cercano: ['¡Mira esto! ', 'Te tengo algo bueno: ', 'Atención, mi gente: '],
    profesional: ['Disponible ahora: ', 'Novedad: ', 'Te presentamos lo nuevo: '],
    divertido: ['Esto se va a acabar rápido 👀 ', 'Ok, esto está buenísimo: ', 'Spoiler: lo vas a querer. ']
  }[c.tono];
  const llamada = {
    vender: ['Escríbenos por DM o WhatsApp para apartarlo.', 'Pídelo hoy por mensaje directo.', 'Aparta el tuyo antes de que se agote.'],
    conocer: ['Síguenos para ver más y comparte con quien lo necesite.', 'Guárdalo y compártelo con tu gente.', 'Síguenos: cada semana hay algo nuevo.'],
    informar: ['Guarda esta publicación para tenerla a mano.', 'Compártelo con alguien a quien le sirva.', '¿Dudas? Pregúntanos en los comentarios.']
  }[c.objetivo];
  const gancho = {
    cercano: [`¿Buscando ${tema}? Quédate hasta el final 👇`, `Si necesitas ${tema}, esto es para ti 👇`, `Nadie te cuenta esto de ${tema} 👇`],
    profesional: [`${tema} en 15 segundos.`, `Lo que debes saber de ${tema}.`, `${tema}: todo en un minuto.`],
    divertido: [`POV: por fin encontraste ${tema} 😳`, `Cuando ves ${tema} a ese precio 🤯`, `Yo después de conseguir ${tema} 😎`]
  }[c.tono];

  const conPrecio = precio ? ` — ${precio}` : '';
  const ubicacion = c.sector ? `📍 ${c.sector}, Santo Domingo` : '';
  const tituloYT = recortar(`${tema}${precio ? ' a ' + precio : ''}${c.sector ? ' | ' + c.sector : ''}`, 70);

  return {
    instagram: `${elige(apertura)}${idea}${conPrecio}.\n\n${elige(llamada)}\n\n${etiquetasDe(c, 4).join(' ')}`,
    tiktok: `${elige(gancho)}\n${idea}${conPrecio}.\n${etiquetasDe(c, 2).join(' ')} #parati`,
    facebook: `${elige(apertura)}${idea}.\n\n${[precio ? '💲 Precio: ' + precio : '', ubicacion].filter(Boolean).join('\n')}${precio || ubicacion ? '\n\n' : ''}${elige(llamada)} También por WhatsApp.`,
    youtube: `${tituloYT}\n\n${idea}. ${elige(llamada)} #Shorts`,
    whatsapp: `🔥 ${tema}${conPrecio}\n${elige(['Pregúntame por aquí 👋', 'Escríbeme si te interesa 👋', 'Disponible hoy 👋'])}`
  };
}

/* ---------- Crear, publicar y simular ---------- */

/** Guarda la idea y deja listos los textos de la IA (en borrador). */
function crearContenido(datos, idsRedes) {
  const c = {
    id: nuevoId('c'),
    usuarioId: usuarioActual().id,
    ...datos,
    titulo: datos.producto || recortar(datos.idea, 48),
    emoji: '✨',
    sector: usuarioActual().sector,
    estado: 'borrador',
    version: 0,
    creado: Date.now(),
    factor: 0.6 + Math.random() * 0.8,  // qué tanto «pega» este contenido
    hitos: 0,
    resumenPublicado: false,
    redes: idsRedes.map(id => ({ id, estado: 'listo', proximo: null, publicadoEn: null, error: '' }))
  };
  c.textos = generarTextos(c);
  const lista = leerContenidos();
  lista.unshift(c);
  if (!guardar('contenidos', lista)) return null; // sin espacio (foto muy pesada)
  return c;
}

/** Pide a la IA otra versión de los textos. */
function regenerarTextos(id) {
  const c = buscarContenido(id);
  if (!c || c.estado !== 'borrador') return;
  c.version = (c.version || 0) + 1;
  c.textos = generarTextos(c);
  guardarContenido(c);
}

/** Publica en todas las redes elegidas, escalonado como en la vida real. */
function publicarContenido(id) {
  const c = buscarContenido(id);
  if (!c || c.estado !== 'borrador') return 0;
  const ahora = Date.now();
  c.estado = 'publicado';
  c.redes.forEach((r, i) => { r.estado = 'cola'; r.proximo = ahora + 1000 + i * 800; });
  guardarContenido(c);
  return c.redes.length;
}

function reintentarRed(id, idRed) {
  const c = buscarContenido(id);
  const r = c && c.redes.find(x => x.id === idRed);
  if (!r) return;
  r.estado = 'cola';
  r.error = '';
  r.proximo = Date.now() + 800;
  c.resumenPublicado = false;
  guardarContenido(c);
}

function agregarFotoContenido(id, foto) {
  const c = buscarContenido(id);
  if (!c) return false;
  c.foto = foto;
  return guardarContenido(c);
}

/** Vistas de una red: crecen rápido al principio y luego se frenan. */
function vistasRed(c, r) {
  if (r.estado !== 'publicado' || !r.publicadoEn) return 0;
  const segundos = (Date.now() - r.publicadoEn) / 1000;
  return Math.round(buscarRed(r.id).tope * c.factor * (1 - Math.exp(-segundos / 900)));
}

function vistasContenido(c) {
  return c.redes.reduce((s, r) => s + vistasRed(c, r), 0);
}

function contarRedes(c) {
  const cuenta = { publicado: 0, error: 0, pendiente: 0 };
  c.redes.forEach(r => {
    if (r.estado === 'publicado') cuenta.publicado++;
    else if (r.estado === 'error') cuenta.error++;
    else if (r.estado !== 'listo') cuenta.pendiente++;
  });
  return cuenta;
}

/** Vistas de este mes de todos los contenidos del usuario. */
function vistasDelMes(usuarioId) {
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  return contenidosDe(usuarioId)
    .filter(c => c.redes.some(r => r.publicadoEn && r.publicadoEn >= inicioMes.getTime()))
    .reduce((s, c) => s + vistasContenido(c), 0);
}

/** Cobro por resultados del mes: lo gratis primero y nunca más del tope. */
function cobroDelMes(vistas) {
  const cobrables = Math.max(0, vistas - COBRO.gratisPorMes);
  return Math.min(COBRO.topeMes, Math.round(cobrables / 1000 * COBRO.porMil));
}

/** Cuánto suma un contenido al cobro (sin descontar lo gratis). */
function aporteContenido(c) {
  return Math.round(vistasContenido(c) / 1000 * COBRO.porMil);
}

/** Número corto: 16,360 → «16.4 mil». */
function compacto(n) {
  if (n < 10000) return n.toLocaleString('en-US');
  return (n / 1000).toFixed(1).replace(/\.0$/, '') + ' mil';
}

/**
 * Avanza la simulación (cada 2 segundos, desde app.js).
 * Devuelve { estado, vistas }: si cambió algún estado (hay que
 * redibujar) o solo los números de vistas (se actualizan en su lugar).
 */
let firmaVistas = '';
function simularContenidos() {
  const ahora = Date.now();
  let huboCambios = false;
  const lista = leerContenidos();

  lista.forEach(c => {
    if (c.estado !== 'publicado') return;
    c.redes.forEach((r, i) => {
      if (!r.proximo || ahora < r.proximo) return;
      huboCambios = true;
      if (r.estado === 'cola') {
        r.estado = 'publicando';
        r.proximo = ahora + 1400 + i * 400;
      } else if (r.estado === 'publicando') {
        r.proximo = null;
        const red = buscarRed(r.id);
        if (red.requiereFoto && !c.foto) {
          r.estado = 'error';
          r.error = `${red.nombre} necesita una foto o un video.`;
        } else {
          r.estado = 'publicado';
          r.publicadoEn = ahora;
        }
      }
    });

    const cuenta = contarRedes(c);
    const enlace = { pantalla: 'contenido', datos: c.id };
    if (!c.resumenPublicado && cuenta.pendiente === 0) {
      c.resumenPublicado = true;
      agregarAlerta(c.usuarioId, 'contenido', `«${c.titulo}» se publicó en ${cuenta.publicado} de ${c.redes.length} apps.`, enlace);
      c.redes.filter(r => r.estado === 'error').forEach(r => {
        agregarAlerta(c.usuarioId, 'contenido', `Error en ${buscarRed(r.id).nombre}: ${r.error} Agrega una foto y se reintenta solo.`, enlace);
      });
    }

    // Avisar cuando el contenido pasa una meta de vistas (solo la más alta si pasó varias)
    const total = vistasContenido(c);
    let meta = c.hitos;
    while (meta < HITOS_VISTAS.length && total >= HITOS_VISTAS[meta]) meta++;
    if (meta > c.hitos) {
      agregarAlerta(c.usuarioId, 'contenido', `«${c.titulo}» llegó a ${HITOS_VISTAS[meta - 1].toLocaleString('en-US')} vistas entre ${cuenta.publicado} apps.`, enlace);
      c.hitos = meta;
      huboCambios = true;
    }
  });

  if (huboCambios) guardar('contenidos', lista);

  // Las vistas cambian solas: avisar si algún número cambió
  const firma = lista.filter(c => c.estado === 'publicado').map(c => vistasContenido(c)).join(',');
  const cambioVistas = firma !== firmaVistas;
  firmaVistas = firma;
  return { estado: huboCambios, vistas: cambioVistas };
}

/** Contenido de ejemplo ya publicado (para que el panel no esté vacío). */
function contenidosDemo(ahora) {
  const hace = horas => ahora - horas * 3600000;
  const c = {
    id: 'c-demo-1', usuarioId: 'u-demo',
    idea: 'Llegaron gomas nuevas para Corolla y Civic, con instalación y balanceo incluidos',
    producto: 'Gomas 205/55 R16', precio: 4500, objetivo: 'vender', tono: 'cercano',
    foto: null, titulo: 'Gomas 205/55 R16', emoji: '🛞', sector: 'Naco',
    estado: 'publicado', version: 0, creado: hace(3), factor: 0.8, hitos: 3, resumenPublicado: true,
    redes: REDES.map(r => ({ id: r.id, estado: 'publicado', proximo: null, publicadoEn: hace(3), error: '' }))
  };
  c.textos = generarTextos(c);
  return [c];
}
