/* =========================================================
   publicaciones.js — Publicar en varias plataformas a la vez
   ---------------------------------------------------------
   Cada publicación guarda el estado que tiene en cada
   plataforma. En esta versión de demostración el avance se
   simula con tiempos; en la versión real cada paso sería una
   llamada a la plataforma (API oficial o publicación asistida).

   Estados por plataforma:
   cola → publicando → publicado (o error)
   publicado → retirando → retirado (cuando se vende)
   ========================================================= */

const ESTADOS_PLATAFORMA = {
  cola: 'En cola',
  publicando: 'Publicando…',
  publicado: 'Publicado',
  error: 'Error',
  retirando: 'Retirando…',
  retirado: 'Retirado'
};

// Mensajes de ejemplo que mandan los interesados
const MENSAJES_INTERESADOS = [
  '¿Todavía está disponible?',
  '¿Cuál es el último precio?',
  '¿Dónde lo puedo ver?',
  '¿Acepta intercambio?',
  'Me interesa, ¿hace entrega?'
];

function leerPublicaciones() {
  return leer('publicaciones', []);
}

function buscarPublicacion(id) {
  return leerPublicaciones().find(p => p.id === id);
}

function publicacionesDe(usuarioId) {
  return leerPublicaciones().filter(p => p.usuarioId === usuarioId).sort((a, b) => b.creado - a.creado);
}

/** Plataformas donde se puede publicar este tipo (SuperCarros: solo vehículos). */
function plataformasPara(tipo) {
  return PLATAFORMAS.filter(p => p.tipos.includes(tipo));
}

/** Cuenta en cuántas plataformas está publicado. */
function contarEstados(pub) {
  const cuenta = { publicado: 0, error: 0, pendiente: 0, retirado: 0 };
  pub.plataformas.forEach(pl => {
    if (pl.estado === 'publicado') cuenta.publicado++;
    else if (pl.estado === 'error') cuenta.error++;
    else if (pl.estado === 'retirado') cuenta.retirado++;
    else cuenta.pendiente++;
  });
  return cuenta;
}

/**
 * Crea la publicación y la pone "en cola" en cada plataforma.
 * Las plataformas arrancan escalonadas, como en la vida real.
 */
function crearPublicacion(datos, idsPlataformas) {
  const ahora = Date.now();
  const pub = {
    id: nuevoId('v'),
    usuarioId: usuarioActual().id,
    ...datos,
    estado: 'activa',
    creado: ahora,
    resumenPublicado: false,
    resumenRetiro: false,
    proximoInteresado: null,
    interesadosTotal: 0,
    plataformas: idsPlataformas.map((id, i) => ({
      id, estado: 'cola', proximo: ahora + 1200 + i * 900, publicadoEn: null, interesados: 0, error: ''
    }))
  };
  const publicaciones = leerPublicaciones();
  publicaciones.unshift(pub);
  if (!guardar('publicaciones', publicaciones)) return null; // sin espacio (foto muy pesada)
  return pub;
}

/** Guarda los cambios de una publicación. */
function actualizarPublicacion(pubCambiada) {
  guardar('publicaciones', leerPublicaciones().map(p => (p.id === pubCambiada.id ? pubCambiada : p)));
}

/** Cambia el precio en todas las plataformas donde está publicado. */
function cambiarPrecio(id, precio) {
  const pub = buscarPublicacion(id);
  if (!pub) return 0;
  pub.precio = precio;
  actualizarPublicacion(pub);
  const enLinea = contarEstados(pub).publicado;
  agregarAlerta(pub.usuarioId, 'precio', `Precio de «${pub.titulo}» actualizado a ${dinero(precio)} en ${enLinea} ${enLinea === 1 ? 'plataforma' : 'plataformas'}.`, { pantalla: 'publicacion', datos: pub.id });
  return enLinea;
}

/** Vuelve a intentar en una plataforma con error. */
function reintentar(id, idPlataforma) {
  const pub = buscarPublicacion(id);
  const pl = pub && pub.plataformas.find(p => p.id === idPlataforma);
  if (!pl) return;
  pl.estado = 'cola';
  pl.error = '';
  pl.proximo = Date.now() + 800;
  pub.resumenPublicado = false;
  actualizarPublicacion(pub);
}

/** Agrega una foto a una publicación existente. */
function agregarFotoPublicacion(id, foto) {
  const pub = buscarPublicacion(id);
  if (!pub) return false;
  pub.foto = foto;
  const publicaciones = leerPublicaciones().map(p => (p.id === id ? pub : p));
  return guardar('publicaciones', publicaciones);
}

/** Marca como vendida y la retira de todas las plataformas a la vez. */
function marcarVendida(id) {
  const pub = buscarPublicacion(id);
  if (!pub) return;
  const ahora = Date.now();
  pub.estado = 'vendida';
  pub.resumenRetiro = false;
  pub.plataformas.forEach((pl, i) => {
    if (pl.estado === 'publicado') {
      pl.estado = 'retirando';
      pl.proximo = ahora + 1000 + i * 600;
    } else {
      pl.estado = 'retirado'; // si no llegó a publicarse, se cancela
    }
  });
  actualizarPublicacion(pub);
}

/**
 * Avanza la simulación. Se llama cada 2 segundos desde app.js.
 * Devuelve true si algo cambió.
 */
function simularPublicaciones() {
  const ahora = Date.now();
  let huboCambios = false;
  const publicaciones = leerPublicaciones();

  publicaciones.forEach(pub => {
    // 1. Avanzar cada plataforma
    pub.plataformas.forEach((pl, i) => {
      if (!pl.proximo || ahora < pl.proximo) return;
      const plataforma = buscarPlataforma(pl.id);
      huboCambios = true;
      if (pl.estado === 'cola') {
        pl.estado = 'publicando';
        pl.proximo = ahora + 1500 + i * 500;
      } else if (pl.estado === 'publicando') {
        pl.proximo = null;
        if (plataforma.requiereFoto && !pub.foto) {
          pl.estado = 'error';
          pl.error = `${plataforma.corto} necesita al menos una foto.`;
        } else {
          pl.estado = 'publicado';
          pl.publicadoEn = ahora;
        }
      } else if (pl.estado === 'retirando') {
        pl.estado = 'retirado';
        pl.proximo = null;
      }
    });

    const cuenta = contarEstados(pub);
    const enlace = { pantalla: 'publicacion', datos: pub.id };

    // 2. Resumen cuando todas terminaron de publicar
    if (pub.estado === 'activa' && !pub.resumenPublicado && cuenta.pendiente === 0) {
      pub.resumenPublicado = true;
      pub.proximoInteresado = ahora + 15000;
      huboCambios = true;
      agregarAlerta(pub.usuarioId, 'publicacion', `«${pub.titulo}» se publicó en ${cuenta.publicado} de ${pub.plataformas.length} plataformas.`, enlace);
      pub.plataformas.filter(pl => pl.estado === 'error').forEach(pl => {
        agregarAlerta(pub.usuarioId, 'publicacion', `Error en ${buscarPlataforma(pl.id).corto}: ${pl.error} Agrega una foto y toca «Reintentar».`, enlace);
      });
    }

    // 3. Resumen cuando se retiró de todas
    if (pub.estado === 'vendida' && !pub.resumenRetiro && cuenta.pendiente === 0) {
      pub.resumenRetiro = true;
      huboCambios = true;
      agregarAlerta(pub.usuarioId, 'venta', `«${pub.titulo}» se marcó como vendido y se retiró de ${pub.plataformas.length} plataformas.`, enlace);
    }

    // 4. Simular mensajes de interesados (hasta 6 por publicación)
    if (pub.estado === 'activa' && pub.proximoInteresado && ahora >= pub.proximoInteresado && pub.interesadosTotal < 6) {
      const enLinea = pub.plataformas.filter(pl => pl.estado === 'publicado');
      if (enLinea.length) {
        const pl = enLinea[pub.interesadosTotal % enLinea.length];
        const mensaje = MENSAJES_INTERESADOS[pub.interesadosTotal % MENSAJES_INTERESADOS.length];
        pl.interesados++;
        pub.interesadosTotal++;
        agregarAlerta(pub.usuarioId, 'interes', `Nuevo interesado en ${buscarPlataforma(pl.id).corto}: «${mensaje}» — ${pub.titulo}`, enlace);
      }
      pub.proximoInteresado = ahora + 30000;
      huboCambios = true;
    }
  });

  if (huboCambios) guardar('publicaciones', publicaciones);
  return huboCambios;
}

/** Vistas aproximadas en una plataforma (simuladas según el tiempo publicado). */
function vistasSimuladas(pl) {
  if (!pl.publicadoEn) return 0;
  const minutos = (Date.now() - pl.publicadoEn) / 60000;
  return Math.min(999, Math.floor(minutos * 2 + pl.interesados * 7));
}
