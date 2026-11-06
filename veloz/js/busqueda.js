/* =========================================================
   busqueda.js — Buscar en todas las plataformas a la vez
   ---------------------------------------------------------
   Junta los anuncios de todas las plataformas, filtra según
   lo que el cliente necesita y los compara por:
   - precio (más barato = mejor)
   - calidad (nota del vendedor × estado del artículo)
   - cercanía (distancia desde el sector del usuario)
   ========================================================= */

// Qué tanto pesa cada criterio en la "Mejor opción"
const PESOS = { precio: 0.45, calidad: 0.30, cercania: 0.25 };

// Un artículo usado vale un poco menos en calidad que uno nuevo
const FACTOR_CONDICION = { 'Nuevo': 1, 'Como nuevo': 0.9, 'Usado': 0.75 };

const ORDENES = {
  equilibrado: 'Mejor opción',
  precio: 'Más barato',
  calidad: 'Mejor calidad',
  cercania: 'Más cerca'
};

function leerListados() {
  return leer('listados', []);
}

function buscarListado(id) {
  return leerListados().find(l => l.id === id);
}

/** Quita tildes y mayúsculas: "Batería" → "bateria". */
function normalizar(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Nota de calidad entre 0 y 1. */
function notaCalidad(listado) {
  return (listado.calificacion / 5) * (FACTOR_CONDICION[listado.condicion] || 0.75);
}

/**
 * Busca y compara. filtros = { texto, tipo, precioMax, distanciaMax, orden }.
 * Devuelve { resultados, porPlataforma, total }.
 */
function buscarAnuncios(filtros, sectorUsuario) {
  const palabras = normalizar(filtros.texto || '').split(/\s+/).filter(Boolean);
  const precioMax = Number(filtros.precioMax) || Infinity;
  const distanciaMax = Number(filtros.distanciaMax) || Infinity;

  // 1. Filtrar: tipo, todas las palabras, precio y distancia
  let resultados = leerListados()
    .filter(l => filtros.tipo === 'todo' || l.tipo === filtros.tipo)
    .filter(l => palabras.every(p => normalizar(`${l.titulo} ${l.palabras}`).includes(p)))
    .map(l => ({ ...l, distancia: distanciaKm(sectorUsuario, l.sector) }))
    .filter(l => l.precio <= precioMax && l.distancia <= distanciaMax);

  // 2. Calcular el puntaje de cada anuncio (0 a 100)
  if (resultados.length) {
    const precioMin = Math.min(...resultados.map(l => l.precio));
    const distMax = Math.max(...resultados.map(l => l.distancia), 1);
    resultados.forEach(l => {
      const precio = precioMin / l.precio;               // 1 = el más barato
      const calidad = notaCalidad(l);                    // 1 = nuevo y vendedor de 5
      const cercania = 1 - l.distancia / (distMax + 1);  // cerca de 1 = el más cercano
      l.puntaje = Math.round(100 * (PESOS.precio * precio + PESOS.calidad * calidad + PESOS.cercania * cercania));
      l.insignias = [];
    });

    // 3. Marcar al ganador de cada criterio
    const ganador = (criterio) => resultados.reduce((mejor, l) => (criterio(l) > criterio(mejor) ? l : mejor));
    ganador(l => l.puntaje).insignias.push('Mejor opción');
    ganador(l => -l.precio).insignias.push('Más barato');
    ganador(l => notaCalidad(l)).insignias.push('Mejor calidad');
    ganador(l => -l.distancia).insignias.push('Más cerca');
  }

  // 4. Ordenar según lo que eligió el usuario
  const comparar = {
    equilibrado: (a, b) => b.puntaje - a.puntaje,
    precio: (a, b) => a.precio - b.precio,
    calidad: (a, b) => notaCalidad(b) - notaCalidad(a),
    cercania: (a, b) => a.distancia - b.distancia
  }[filtros.orden || 'equilibrado'];
  resultados.sort(comparar);

  // 5. Contar resultados por plataforma
  const porPlataforma = {};
  PLATAFORMAS.forEach(p => { porPlataforma[p.id] = resultados.filter(l => l.plataforma === p.id).length; });

  return { resultados, porPlataforma, total: resultados.length };
}

/** Precio promedio de los anuncios encontrados (para comparar). */
function precioPromedio(resultados) {
  if (!resultados.length) return 0;
  return resultados.reduce((suma, l) => suma + l.precio, 0) / resultados.length;
}

/* ---------- Búsquedas guardadas con alerta ---------- */

function busquedasDe(usuarioId) {
  return leer('busquedas', []).filter(b => b.usuarioId === usuarioId);
}

function guardarBusqueda(filtros) {
  const ahora = Date.now();
  const busqueda = {
    id: nuevoId('b'),
    usuarioId: usuarioActual().id,
    texto: filtros.texto || '',
    tipo: filtros.tipo,
    precioMax: Number(filtros.precioMax) || 0,
    distanciaMax: Number(filtros.distanciaMax) || 0,
    creado: ahora,
    proximaRevision: ahora + 20000, // primera revisión en 20 s (demo)
    coincidencias: 0
  };
  const busquedas = leer('busquedas', []);
  busquedas.push(busqueda);
  guardar('busquedas', busquedas);
  return busqueda;
}

function eliminarBusqueda(id) {
  guardar('busquedas', leer('busquedas', []).filter(b => b.id !== id));
}

/** Nombre corto de una búsqueda: «corolla» o «Piezas». */
function nombreBusqueda(b) {
  return b.texto ? `«${b.texto}»` : (b.tipo === 'pieza' ? 'Piezas' : b.tipo === 'vehiculo' ? 'Vehículos' : 'Todo');
}

/**
 * Simula que aparecen anuncios nuevos que coinciden con una
 * búsqueda guardada (hasta 2 por búsqueda) y avisa al usuario.
 */
function simularBusquedas() {
  const ahora = Date.now();
  const busquedas = leer('busquedas', []);
  let huboCambios = false;

  busquedas.forEach(b => {
    if (ahora < b.proximaRevision || b.coincidencias >= 2) return;
    const usuario = leerUsuarios().find(u => u.id === b.usuarioId);
    if (!usuario) return;
    const { resultados } = buscarAnuncios({ ...b, orden: 'equilibrado' }, usuario.sector);
    b.proximaRevision = ahora + 45000;
    huboCambios = true;
    if (!resultados.length) return;

    // Nuevo anuncio basado en el mejor resultado, un 5 % más barato,
    // en otra plataforma y otro sector
    const base = resultados[0];
    const plataformas = PLATAFORMAS.filter(p => p.tipos.includes(base.tipo) && p.id !== base.plataforma);
    const sectores = Object.keys(SECTORES).filter(s => s !== base.sector);
    const redondeo = base.tipo === 'vehiculo' ? 5000 : 50;
    const nuevo = {
      ...base,
      id: nuevoId('l'),
      precio: Math.round((base.precio * 0.95) / redondeo) * redondeo,
      plataforma: plataformas[(b.coincidencias + 1) % plataformas.length].id,
      sector: sectores[(b.coincidencias * 3 + 2) % sectores.length],
      nuevo: true
    };
    delete nuevo.distancia; delete nuevo.puntaje; delete nuevo.insignias;
    guardar('listados', leerListados().concat(nuevo));
    b.coincidencias++;

    const distancia = textoDistancia(distanciaKm(usuario.sector, nuevo.sector));
    agregarAlerta(b.usuarioId, 'busqueda',
      `Nueva coincidencia para ${nombreBusqueda(b)}: ${nuevo.titulo} a ${dinero(nuevo.precio)} en ${buscarPlataforma(nuevo.plataforma).corto}, a ${distancia}.`,
      { pantalla: 'resultado', datos: nuevo.id });
  });

  if (huboCambios) guardar('busquedas', busquedas);
  return huboCambios;
}
