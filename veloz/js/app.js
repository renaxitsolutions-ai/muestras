/* =========================================================
   app.js — Pantallas y navegación de VELOZ
   ---------------------------------------------------------
   Cómo funciona:
   1. Cada pantalla es una función que devuelve HTML (texto).
   2. pintar() pone ese HTML dentro de <div id="app">.
   3. Los botones llevan data-accion="..." y un solo
      "escuchador" de clics decide qué hacer (delegación).
   4. Cada 2 segundos un temporizador avanza la simulación
      (publicaciones, interesados y búsquedas guardadas) y
      dispara las alarmas.
   ========================================================= */

/* ---------- Estado de la interfaz ---------- */
const estado = {
  pantalla: 'inicio',
  datos: null,          // id de la publicación o anuncio que se está viendo
  historial: [],        // pantallas anteriores para el botón «Volver»
  confirmar: null,      // acción que espera un segundo toque
  filtroVentas: 'activa',
  tipoNuevo: 'producto',
  fotoNueva: null,
  filtros: { texto: '', tipo: 'vehiculo', precioMax: '', distanciaMax: '', orden: 'equilibrado' },
  busquedaHecha: null,  // resultado de la última búsqueda
  busquedaGuardada: false,
  buscando: false,
  progreso: 0
};

const PANTALLAS_SIN_SESION = ['login', 'registro'];
// Pantallas sin formularios: se pueden redibujar cuando llega una alerta
const PANTALLAS_VIVAS = ['inicio', 'vender', 'publicacion', 'alertas'];
const EMOJI_TIPO = { producto: '🛍️', vehiculo: '🚗', pieza: '⚙️' };

/* ---------- Navegación ---------- */

function ir(pantalla, datos = null) {
  estado.historial.push({ pantalla: estado.pantalla, datos: estado.datos });
  abrir(pantalla, datos);
}

function irPestana(pantalla) {
  estado.historial = [];
  abrir(pantalla);
}

function volver() {
  const anterior = estado.historial.pop();
  if (anterior) abrir(anterior.pantalla, anterior.datos);
  else abrir('inicio');
}

function abrir(pantalla, datos = null) {
  estado.pantalla = pantalla;
  estado.datos = datos;
  estado.confirmar = null;
  if (pantalla === 'nueva') estado.fotoNueva = null;
  if (pantalla !== 'buscar') estado.buscando = false;
  pintar();
  window.scrollTo(0, 0);
}

function pintar() {
  if (!usuarioActual() && !PANTALLAS_SIN_SESION.includes(estado.pantalla)) estado.pantalla = 'login';
  if (estado.pantalla === 'alertas') marcarAlertasLeidas(usuarioActual().id);
  document.getElementById('app').innerHTML = PANTALLAS[estado.pantalla]();
}

/* ---------- Utilidades ---------- */

/** Evita que un texto escrito por el usuario se ejecute como HTML. */
function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function primerNombre(nombre) { return nombre.split(' ')[0]; }

function iniciales(nombre) {
  return nombre.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
}

function fechaCorta(fecha) {
  const d = new Date(fecha);
  return d.toLocaleDateString('es-DO', { day: 'numeric', month: 'short' }) + ', ' +
    d.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
}

function haceCuanto(fecha) {
  const segundos = (Date.now() - fecha) / 1000;
  if (segundos < 60) return 'Ahora';
  if (segundos < 3600) return `Hace ${Math.floor(segundos / 60)} min`;
  if (segundos < 86400) return `Hace ${Math.floor(segundos / 3600)} h`;
  return fechaCorta(fecha);
}

function km(valor) { return textoDistancia(valor); }

let temporizadorToast;
function mostrarToast(texto) {
  const toast = document.getElementById('aviso-flotante');
  toast.textContent = texto;
  toast.hidden = false;
  toast.classList.remove('animar');
  void toast.offsetWidth; // reinicia la animación
  toast.classList.add('animar');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { toast.hidden = true; }, 4000);
}

/** Muestra un error dentro de un formulario sin borrar lo escrito. */
function mostrarError(formulario, texto) {
  const caja = formulario.querySelector('.error');
  caja.textContent = texto;
  caja.hidden = false;
  caja.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/** ¿La persona está escribiendo en un campo? (para no redibujar encima) */
function campoActivo() {
  const el = document.activeElement;
  return el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/** Lee una imagen y la achica a 600 px para que ocupe poco espacio. */
function leerImagen(archivo, alTerminar) {
  if (!archivo) return;
  if (!archivo.type.startsWith('image/')) {
    mostrarToast('Elige un archivo de imagen (JPG o PNG).');
    return;
  }
  const lector = new FileReader();
  lector.onload = () => {
    const imagen = new Image();
    imagen.onload = () => {
      const escala = Math.min(1, 600 / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      alTerminar(lienzo.toDataURL('image/jpeg', 0.75));
    };
    imagen.src = lector.result;
  };
  lector.readAsDataURL(archivo);
}

/* ---------- Íconos (SVG) ---------- */
const TRAZOS = {
  inicio: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  vender: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  campana: '<path d="M6 9a6 6 0 1112 0c0 5 2 7 2 7H4s2-2 2-7"/><path d="M10 20a2 2 0 004 0"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  mas: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  ajustes: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  rayo: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'
};

function icono(nombre) {
  return `<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre]}</svg>`;
}

/* ---------- Piezas que se repiten ---------- */

/**
 * Encabezado. Izquierda: «Volver» en pantallas internas, el título
 * en las pestañas y el logo en Inicio. Derecha: un botón opcional.
 */
function encabezado(titulo, conVolver = false, derecha = '') {
  let izquierda = `<p class="logo">VELOZ<span>.</span></p>`;
  if (conVolver) izquierda = `<button class="boton-icono" data-accion="volver" aria-label="Volver">${icono('atras')}</button>`;
  else if (titulo) izquierda = `<h1 class="titulo-pantalla titulo-pestana">${titulo}</h1>`;
  return `<header class="encabezado">
    ${izquierda}
    ${titulo && conVolver ? `<h1 class="titulo-pantalla">${titulo}</h1>` : ''}
    ${derecha || '<span class="espacio" aria-hidden="true"></span>'}
  </header>`;
}

function barraNavegacion() {
  const sinLeer = alertasSinLeer(usuarioActual().id);
  const pestanas = [['inicio', 'Inicio', 'inicio'], ['vender', 'Vender', 'vender'], ['buscar', 'Buscar', 'buscar'], ['alertas', 'Alertas', 'campana'], ['perfil', 'Perfil', 'perfil']];
  const actual = { nueva: 'vender', publicacion: 'vender', resultado: 'buscar', ajustes: 'alertas' }[estado.pantalla] || estado.pantalla;
  return `<nav class="barra-nav" aria-label="Navegación principal">
    ${pestanas.map(([destino, texto, ic]) => {
      const activa = actual === destino;
      const contador = destino === 'alertas' && sinLeer ? `<span class="contador">${sinLeer}</span>` : '';
      return `<button class="nav-item ${activa ? 'activo' : ''}" data-accion="pestana" data-destino="${destino}" ${activa ? 'aria-current="page"' : ''}>
        ${icono(ic)}<span>${texto}</span>${contador}
      </button>`;
    }).join('')}
  </nav>`;
}

function foto(item, clase = 'foto') {
  const contenido = item.foto
    ? `<img src="${item.foto}" alt="${esc(item.titulo)}">`
    : `<span class="emoji" role="img" aria-label="${esc(item.titulo)}">${item.emoji || EMOJI_TIPO[item.tipo] || '🛍️'}</span>`;
  return `<div class="${clase}">${contenido}</div>`;
}

function estadoVacio(texto, textoBoton = '', accion = '', destino = '') {
  return `<div class="vacio">
    <p>${texto}</p>
    ${textoBoton ? `<button class="boton boton-secundario" data-accion="${accion}" data-destino="${destino}">${textoBoton}</button>` : ''}
  </div>`;
}

function sigla(idPlataforma, estadoPl = '') {
  const p = buscarPlataforma(idPlataforma);
  return `<span class="sigla ${estadoPl ? 'sigla-' + estadoPl : ''}" title="${esc(p.nombre)}${estadoPl ? ': ' + ESTADOS_PLATAFORMA[estadoPl] : ''}">${p.sigla}</span>`;
}

const ETIQUETA_ALERTA = { publicacion: 'Publicación', interes: 'Interesado', busqueda: 'Búsqueda', precio: 'Precio', venta: 'Venta' };

function itemAlerta(a) {
  const contenido = `<span class="tipo-alerta tipo-${a.tipo}">${ETIQUETA_ALERTA[a.tipo]}</span>
    <span>${esc(a.texto)}</span>
    <small>${haceCuanto(a.fecha)}</small>`;
  return a.enlace
    ? `<li><button class="aviso ${a.leida ? '' : 'nuevo'}" data-accion="abrir-enlace" data-pantalla="${a.enlace.pantalla}" data-id="${a.enlace.datos}">${contenido}</button></li>`
    : `<li><div class="aviso ${a.leida ? '' : 'nuevo'}">${contenido}</div></li>`;
}

const NOTA_DEMO = '<p class="nota nota-demo">Modo demostración: las publicaciones, búsquedas y mensajes se simulan con datos de ejemplo.</p>';

/* =========================================================
   PANTALLAS
   ========================================================= */

function pantallaLogin() {
  return `<main class="contenido contenido-login">
    <div class="bienvenida">
      <p class="logo logo-grande">VELOZ<span>.</span></p>
      <p class="lema">Publica en todas. Busca en todas. Te avisamos de todo.</p>
    </div>
    <form id="form-login" class="formulario" novalidate>
      <div class="campo">
        <label for="login-correo">Correo</label>
        <input id="login-correo" name="correo" type="email" autocomplete="email" placeholder="tu@correo.com" required>
      </div>
      <div class="campo">
        <label for="login-clave">Contraseña</label>
        <input id="login-clave" name="clave" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres" required>
      </div>
      <p class="error" hidden></p>
      <button class="boton boton-principal ancho" type="submit">Entrar</button>
    </form>
    <button class="boton boton-suave ancho" data-accion="ir" data-destino="registro">Crear cuenta nueva</button>
    <section class="cuentas-prueba" aria-labelledby="titulo-prueba">
      <h2 id="titulo-prueba" class="etiqueta">Probar sin registrarse</h2>
      <button class="boton boton-secundario ancho" data-accion="entrar-demo">Entrar con la cuenta de demostración</button>
      <p class="nota">Correo: demo@veloz.do · Contraseña: veloz123</p>
    </section>
  </main>`;
}

function opcionesSector(elegido) {
  return Object.keys(SECTORES).map(s => `<option value="${s}" ${s === elegido ? 'selected' : ''}>${s}</option>`).join('');
}

function pantallaRegistro() {
  return `${encabezado('Crear cuenta', true)}
  <main class="contenido">
    <form id="form-registro" class="formulario" novalidate>
      <div class="campo">
        <label for="reg-nombre">Nombre completo</label>
        <input id="reg-nombre" name="nombre" type="text" autocomplete="name" placeholder="Ej.: María Pérez" required>
      </div>
      <div class="campo">
        <label for="reg-correo">Correo</label>
        <input id="reg-correo" name="correo" type="email" autocomplete="email" placeholder="tu@correo.com" required>
      </div>
      <div class="campo">
        <label for="reg-clave">Contraseña</label>
        <input id="reg-clave" name="clave" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required>
      </div>
      <div class="campo">
        <label for="reg-sector">Tu sector</label>
        <select id="reg-sector" name="sector">${opcionesSector('Naco')}</select>
        <small class="ayuda">Lo usamos para decirte qué tan cerca está cada anuncio.</small>
      </div>
      <p class="error" hidden></p>
      <button class="boton boton-principal ancho" type="submit">Crear cuenta</button>
      <p class="nota">Al crear tu cuenta aceptas la <a class="enlace" href="privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.</p>
    </form>
  </main>`;
}

/* ---------- Inicio (panel) ---------- */

function pantallaInicio() {
  const u = usuarioActual();
  const pubs = publicacionesDe(u.id);
  const activas = pubs.filter(p => p.estado === 'activa');
  const interesados = activas.reduce((s, p) => s + p.interesadosTotal, 0);
  const guardadas = busquedasDe(u.id).length;
  const alertas = alertasDe(u.id).slice(0, 3);
  const sinLeer = alertasSinLeer(u.id);

  return `${encabezado('', false, `<button class="boton-icono" data-accion="pestana" data-destino="alertas" aria-label="Alertas${sinLeer ? ` (${sinLeer} sin leer)` : ''}">${icono('campana')}${sinLeer ? `<span class="contador">${sinLeer}</span>` : ''}</button>`)}
  <main class="contenido">
    <div class="bloque">
      <p class="saludo">Hola, ${esc(primerNombre(u.nombre))}</p>
      <h1 class="titulo-grande">¿Qué quieres hacer hoy?</h1>
    </div>
    <div class="acciones-grandes">
      <button class="accion-grande" data-accion="ir" data-destino="nueva">
        ${icono('vender')}
        <span class="accion-titulo">Vender en todas</span>
        <span class="accion-texto">Publica una vez y sale en ${PLATAFORMAS.length} plataformas.</span>
      </button>
      <button class="accion-grande accion-oscura" data-accion="pestana" data-destino="buscar">
        ${icono('buscar')}
        <span class="accion-titulo">Buscar en todas</span>
        <span class="accion-texto">Carros y piezas por precio, calidad y cercanía.</span>
      </button>
    </div>
    <div class="metricas">
      <button class="metrica" data-accion="pestana" data-destino="vender"><strong>${activas.length}</strong><span>Publicaciones activas</span></button>
      <button class="metrica" data-accion="pestana" data-destino="vender"><strong>${interesados}</strong><span>Interesados</span></button>
      <button class="metrica" data-accion="pestana" data-destino="buscar"><strong>${guardadas}</strong><span>Búsquedas con alarma</span></button>
    </div>
    <div class="fila-titulo">
      <h2 class="seccion-titulo">Últimas alertas</h2>
      <button class="enlace-boton" data-accion="pestana" data-destino="alertas">Ver todas</button>
    </div>
    ${alertas.length ? `<ul class="lista">${alertas.map(itemAlerta).join('')}</ul>` : '<p class="nota">Aquí aparecerán tus alertas.</p>'}
    ${NOTA_DEMO}
  </main>
  ${barraNavegacion()}`;
}

/* ---------- Mis ventas ---------- */

function tarjetaPublicacion(pub) {
  const c = contarEstados(pub);
  const resumen = pub.estado === 'vendida'
    ? 'Vendido · retirado de todas'
    : c.pendiente ? `Publicando en ${pub.plataformas.length} plataformas…` : `${c.publicado} de ${pub.plataformas.length} publicadas · ${pub.interesadosTotal} interesados`;
  return `<button class="tarjeta-pub" data-accion="ver-publicacion" data-id="${pub.id}">
    ${foto(pub, 'foto foto-mini')}
    <span class="linea-info">
      <span class="nombre-producto">${esc(pub.titulo)}</span>
      <span class="precio">${dinero(pub.precio)}</span>
      <span class="siglas">${pub.plataformas.map(pl => sigla(pl.id, pl.estado)).join('')}</span>
      <span class="detalle">${resumen}</span>
    </span>
  </button>`;
}

function pantallaVender() {
  const pubs = publicacionesDe(usuarioActual().id).filter(p => p.estado === estado.filtroVentas);
  const lista = pubs.length
    ? `<div class="lista">${pubs.map(tarjetaPublicacion).join('')}</div>`
    : estadoVacio(estado.filtroVentas === 'activa' ? 'No tienes publicaciones activas.' : 'Todavía no has marcado ventas.');
  return `${encabezado('Mis ventas')}
  <main class="contenido">
    <button class="boton boton-principal ancho" data-accion="ir" data-destino="nueva">${icono('mas')} Nueva publicación</button>
    <div class="chips" role="group" aria-label="Filtrar publicaciones">
      <button class="chip ${estado.filtroVentas === 'activa' ? 'activo' : ''}" data-accion="filtro-ventas" data-valor="activa" aria-pressed="${estado.filtroVentas === 'activa'}">Activas</button>
      <button class="chip ${estado.filtroVentas === 'vendida' ? 'activo' : ''}" data-accion="filtro-ventas" data-valor="vendida" aria-pressed="${estado.filtroVentas === 'vendida'}">Vendidas</button>
    </div>
    ${lista}
  </main>
  ${barraNavegacion()}`;
}

/* ---------- Nueva publicación ---------- */

function pantallaNueva() {
  const u = usuarioActual();
  const tipo = estado.tipoNuevo;
  const anioMax = new Date().getFullYear() + 1;
  return `${encabezado('Nueva publicación', true)}
  <main class="contenido">
    <form id="form-publicar" class="formulario" novalidate>
      <fieldset class="campo">
        <legend>¿Qué vas a vender?</legend>
        <div class="segmento">
          ${Object.keys(TIPOS).map(t => `<label><input type="radio" name="tipo" value="${t}" ${t === tipo ? 'checked' : ''}><span>${TIPOS[t]}</span></label>`).join('')}
        </div>
      </fieldset>

      <div class="campo">
        <span class="etiqueta-campo">Foto</span>
        <label class="subir-foto">
          <input id="foto" name="foto" type="file" accept="image/*" class="oculto-visual">
          <span id="vista-foto" class="vista-foto">${icono('camara')}<span>Toca para elegir una foto</span></span>
        </label>
        <small class="ayuda">Instagram no acepta publicaciones sin foto.</small>
      </div>

      <div class="campo">
        <label for="p-titulo">Título</label>
        <input id="p-titulo" name="titulo" type="text" maxlength="70" placeholder="Ej.: Toyota Corolla 2015 o Batería 12 V" required>
      </div>
      <div class="dos-columnas">
        <div class="campo">
          <label for="p-precio">Precio (RD$)</label>
          <input id="p-precio" name="precio" type="number" inputmode="numeric" min="1" step="1" placeholder="650000" required>
        </div>
        <div class="campo">
          <label for="p-condicion">Estado</label>
          <select id="p-condicion" name="condicion">${CONDICIONES.map(c => `<option>${c}</option>`).join('')}</select>
        </div>
      </div>
      <div class="campo">
        <label for="p-sector">Sector donde está</label>
        <select id="p-sector" name="sector">${opcionesSector(u.sector)}</select>
      </div>

      <fieldset id="campos-vehiculo" class="campo grupo-vehiculo" ${tipo === 'vehiculo' ? '' : 'hidden'}>
        <legend>Datos del vehículo</legend>
        <div class="dos-columnas">
          <div class="campo"><label for="p-marca">Marca</label><input id="p-marca" name="marca" type="text" placeholder="Toyota"></div>
          <div class="campo"><label for="p-modelo">Modelo</label><input id="p-modelo" name="modelo" type="text" placeholder="Corolla"></div>
          <div class="campo"><label for="p-anio">Año</label><input id="p-anio" name="anio" type="number" inputmode="numeric" min="1980" max="${anioMax}" placeholder="2015"></div>
          <div class="campo"><label for="p-km">Kilometraje</label><input id="p-km" name="km" type="number" inputmode="numeric" min="0" placeholder="98000"></div>
          <div class="campo"><label for="p-transmision">Transmisión</label><select id="p-transmision" name="transmision"><option>Automática</option><option>Manual</option></select></div>
          <div class="campo"><label for="p-combustible">Combustible</label><select id="p-combustible" name="combustible"><option>Gasolina</option><option>Gasoil</option><option>GLP</option><option>Híbrido</option></select></div>
        </div>
      </fieldset>

      <div class="campo">
        <label for="p-descripcion">Descripción</label>
        <textarea id="p-descripcion" name="descripcion" maxlength="500" placeholder="Estado, detalles, si acepta intercambio…"></textarea>
      </div>

      <fieldset class="campo">
        <legend>Publicar en</legend>
        <div class="opciones">
          ${PLATAFORMAS.map(p => {
            const permitido = p.tipos.includes(tipo);
            const notas = [p.conexion, p.requiereFoto ? 'requiere foto' : '', p.id === 'supercarros' ? 'solo vehículos' : ''].filter(Boolean).join(' · ');
            return `<label class="opcion opcion-plataforma" data-plataforma="${p.id}">
              <input type="checkbox" name="plataformas" value="${p.id}" ${permitido ? 'checked' : 'disabled'}>
              ${sigla(p.id)}
              <span><strong>${p.nombre}</strong><small>${notas}</small></span>
            </label>`;
          }).join('')}
        </div>
      </fieldset>

      <p class="error" hidden></p>
      <button class="boton boton-principal ancho" type="submit"><span>Publicar en <span id="contador-plataformas">${plataformasPara(tipo).length}</span> plataformas</span></button>
    </form>
  </main>`;
}

/** Al cambiar el tipo: muestra los datos de vehículo y activa o desactiva SuperCarros. */
function ajustarFormularioTipo(tipo) {
  estado.tipoNuevo = tipo;
  document.getElementById('campos-vehiculo').hidden = tipo !== 'vehiculo';
  PLATAFORMAS.forEach(p => {
    const casilla = document.querySelector(`.opcion-plataforma[data-plataforma="${p.id}"] input`);
    const permitido = p.tipos.includes(tipo);
    if (casilla.disabled === permitido) casilla.checked = permitido;
    casilla.disabled = !permitido;
  });
  actualizarContadorPlataformas();
}

function actualizarContadorPlataformas() {
  const marcadas = document.querySelectorAll('#form-publicar input[name="plataformas"]:checked').length;
  document.getElementById('contador-plataformas').textContent = marcadas;
}

/* ---------- Detalle de publicación ---------- */

function detallePlataforma(pub, pl) {
  switch (pl.estado) {
    case 'publicado': return `${vistasSimuladas(pl)} vistas · ${pl.interesados} interesados`;
    case 'error': return esc(pl.error);
    case 'cola': return 'Esperando su turno';
    case 'publicando': return 'Subiendo el anuncio…';
    case 'retirando': return 'Quitando el anuncio…';
    default: return 'Anuncio retirado';
  }
}

function pantallaPublicacion() {
  const pub = buscarPublicacion(estado.datos);
  if (!pub) return `${encabezado('Publicación', true)}<main class="contenido">${estadoVacio('Esta publicación ya no existe.')}</main>`;
  const c = contarEstados(pub);
  const v = pub.vehiculo;
  const confirmando = estado.confirmar === 'vender-' + pub.id;

  const resumen = pub.estado === 'vendida'
    ? `<p class="pill pill-retirado">Vendido</p><p class="nota">${c.pendiente ? 'Retirando de todas las plataformas…' : 'Se retiró de todas las plataformas.'}</p>`
    : c.pendiente
      ? `<p class="pill pill-publicando">Publicando</p><p class="nota">Subiendo a ${pub.plataformas.length} plataformas a la vez…</p>`
      : `<p class="pill pill-publicado">Publicado en ${c.publicado} de ${pub.plataformas.length}</p><p class="nota">${pub.interesadosTotal} interesados en total</p>`;

  const filas = pub.plataformas.map(pl => {
    const p = buscarPlataforma(pl.id);
    let accion = '';
    if (pl.estado === 'error' && pub.estado === 'activa') {
      accion = p.requiereFoto && !pub.foto
        ? `<label class="boton boton-pequeno boton-secundario">${icono('camara')} Agregar foto<input id="foto-pub" data-id="${pub.id}" type="file" accept="image/*" class="oculto-visual"></label>`
        : `<button class="boton boton-pequeno boton-secundario" data-accion="reintentar" data-id="${pub.id}" data-plataforma="${pl.id}">Reintentar</button>`;
    }
    return `<li class="plataforma-fila">
      ${sigla(pl.id, pl.estado)}
      <span class="linea-info"><strong>${p.nombre}</strong><small>${detallePlataforma(pub, pl)}</small></span>
      <span class="pill pill-${pl.estado}">${ESTADOS_PLATAFORMA[pl.estado]}</span>
      ${accion ? `<span class="fila-accion">${accion}</span>` : ''}
    </li>`;
  }).join('');

  let acciones = '';
  if (pub.estado === 'activa') {
    acciones = estado.confirmar === 'precio'
      ? `<form id="form-precio" class="formulario resumen" novalidate>
          <div class="campo"><label for="nuevo-precio">Nuevo precio (RD$)</label><input id="nuevo-precio" name="precio" type="number" inputmode="numeric" min="1" value="${pub.precio}"></div>
          <p class="error" hidden></p>
          <div class="dos-columnas">
            <button class="boton boton-suave" type="button" data-accion="cancelar">Cancelar</button>
            <button class="boton boton-principal" type="submit">Cambiar en todas</button>
          </div>
        </form>`
      : `<div class="lista-acciones">
          <button class="boton boton-suave ancho" data-accion="pedir-precio">Cambiar precio en todas</button>
          <button class="boton ${confirmando ? 'boton-alerta' : 'boton-secundario'} ancho" data-accion="vendido" data-id="${pub.id}">
            ${confirmando ? 'Toca otra vez: se retira de todas' : 'Marcar como vendido'}
          </button>
        </div>`;
  }

  return `${encabezado(TIPOS[pub.tipo], true)}
  <main class="contenido">
    <div class="cabecera-pub">
      ${foto(pub, 'foto foto-media')}
      <div class="bloque">
        <h2 class="nombre-detalle">${esc(pub.titulo)}</h2>
        <p class="precio precio-grande">${dinero(pub.precio)}</p>
        <p class="detalle">${esc(pub.condicion)} · ${esc(pub.sector)}</p>
        ${v ? `<p class="detalle">${esc(v.marca)} ${esc(v.modelo)} · ${v.anio} · ${Number(v.km).toLocaleString('en-US')} km · ${esc(v.transmision)} · ${esc(v.combustible)}</p>` : ''}
      </div>
    </div>
    <section class="estado-pub" aria-live="polite">${resumen}</section>
    <h2 class="seccion-titulo">Plataformas</h2>
    <ul class="lista">${filas}</ul>
    ${acciones}
    ${pub.descripcion ? `<p class="descripcion">${esc(pub.descripcion)}</p>` : ''}
    ${NOTA_DEMO}
  </main>`;
}

/* ---------- Buscar en todas ---------- */

function pantallaBuscar() {
  const f = estado.filtros;
  const formulario = `<form id="form-buscar" class="formulario" novalidate>
    <div class="segmento" role="radiogroup" aria-label="Qué buscas">
      ${[['vehiculo', 'Carros'], ['pieza', 'Piezas'], ['todo', 'Todo']].map(([v, t]) => `<label><input type="radio" name="tipo" value="${v}" ${f.tipo === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}
    </div>
    <label class="buscador" for="b-texto">
      ${icono('buscar')}
      <input id="b-texto" name="texto" type="search" value="${esc(f.texto)}" placeholder="Ej.: corolla, alternador, gomas R15" autocomplete="off">
    </label>
    <div class="dos-columnas">
      <div class="campo"><label for="b-precio">Precio máximo (RD$)</label><input id="b-precio" name="precioMax" type="number" inputmode="numeric" min="0" value="${esc(f.precioMax)}" placeholder="Sin límite"></div>
      <div class="campo"><label for="b-distancia">Distancia</label>
        <select id="b-distancia" name="distanciaMax">
          ${[['', 'Sin límite'], ['5', 'Hasta 5 km'], ['10', 'Hasta 10 km'], ['20', 'Hasta 20 km']].map(([v, t]) => `<option value="${v}" ${String(f.distanciaMax) === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="campo"><label for="b-orden">Ordenar por</label>
      <select id="b-orden" name="orden">${Object.entries(ORDENES).map(([v, t]) => `<option value="${v}" ${f.orden === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <button class="boton boton-principal ancho" type="submit">${icono('buscar')} Buscar en ${PLATAFORMAS.length} plataformas</button>
  </form>`;

  let debajo;
  if (estado.buscando) debajo = vistaProgreso();
  else if (estado.busquedaHecha) debajo = vistaResultados();
  else debajo = vistaGuardadas();

  return `${encabezado('Buscar en todas')}
  <main class="contenido">${formulario}${debajo}</main>
  ${barraNavegacion()}`;
}

function vistaProgreso() {
  const r = estado.busquedaHecha;
  return `<section class="progreso-busqueda" aria-live="polite">
    <h2 class="seccion-titulo">Buscando en ${PLATAFORMAS.length} plataformas…</h2>
    <ul class="lista">
      ${PLATAFORMAS.map((p, i) => {
        const clase = i < estado.progreso ? 'listo' : i === estado.progreso ? 'activo' : '';
        const texto = i < estado.progreso ? `${r.porPlataforma[p.id]} anuncios` : i === estado.progreso ? 'Buscando…' : 'En espera';
        return `<li class="progreso-fila ${clase}">${sigla(p.id)}<span>${p.nombre}</span><span class="progreso-texto">${texto}</span></li>`;
      }).join('')}
    </ul>
  </section>`;
}

function vistaResultados() {
  const r = estado.busquedaHecha;
  const u = usuarioActual();
  if (!r.total) {
    return estadoVacio('No encontramos anuncios con esos filtros. Prueba quitar el precio máximo o la distancia.');
  }
  const plataformasConResultados = Object.values(r.porPlataforma).filter(n => n > 0).length;
  const tarjetas = r.resultados.map(l => `
    <button class="tarjeta-resultado" data-accion="ver-resultado" data-id="${l.id}">
      ${foto(l, 'foto foto-mini')}
      <span class="linea-info">
        <span class="insignias">
          ${l.nuevo ? '<span class="insignia insignia-nuevo">Nuevo</span>' : ''}
          ${l.insignias.map(i => `<span class="insignia ${i === 'Mejor opción' ? 'insignia-principal' : ''}">${i}</span>`).join('')}
        </span>
        <span class="nombre-producto">${esc(l.titulo)}</span>
        <span class="precio">${dinero(l.precio)}</span>
        <span class="detalle">${buscarPlataforma(l.plataforma).corto} · ${esc(l.sector)} · a ${km(l.distancia)}</span>
        <span class="detalle">${esc(l.condicion)} · Vendedor ${l.calificacion.toFixed(1)}/5${l.anio ? ` · ${l.anio} · ${l.km.toLocaleString('en-US')} km` : ''}</span>
      </span>
      <span class="puntaje" aria-label="Puntaje ${l.puntaje} de 100"><strong>${l.puntaje}</strong><small>pts</small></span>
    </button>`).join('');

  return `<section class="bloque">
      <p class="etiqueta">Comparación</p>
      <h2 class="seccion-titulo">${r.total} ${r.total === 1 ? 'anuncio' : 'anuncios'} en ${plataformasConResultados} ${plataformasConResultados === 1 ? 'plataforma' : 'plataformas'}</h2>
      <div class="siglas">${PLATAFORMAS.map(p => `<span class="chip-dato">${p.corto}: ${r.porPlataforma[p.id]}</span>`).join('')}</div>
      <p class="nota">Distancias aproximadas desde ${esc(u.sector)}. El puntaje combina precio (45 %), calidad (30 %) y cercanía (25 %).</p>
    </section>
    <button class="boton ${estado.busquedaGuardada ? 'boton-suave' : 'boton-secundario'} ancho" data-accion="guardar-busqueda" ${estado.busquedaGuardada ? 'disabled' : ''}>
      ${icono('campana')} ${estado.busquedaGuardada ? 'Alarma activada para esta búsqueda' : 'Avisarme si aparece algo nuevo'}
    </button>
    <div class="lista">${tarjetas}</div>
    ${NOTA_DEMO}`;
}

function vistaGuardadas() {
  const guardadas = busquedasDe(usuarioActual().id);
  const sugerencias = [['corolla', 'vehiculo'], ['civic', 'vehiculo'], ['alternador', 'pieza'], ['gomas', 'pieza'], ['bateria', 'pieza']];
  return `<section class="bloque">
      <h2 class="seccion-titulo">Prueba con</h2>
      <div class="chips">${sugerencias.map(([t, tipo]) => `<button class="chip" data-accion="sugerencia" data-texto="${t}" data-tipo="${tipo}">${t}</button>`).join('')}</div>
    </section>
    <section class="bloque">
      <h2 class="seccion-titulo">Búsquedas con alarma</h2>
      ${guardadas.length ? `<ul class="lista">${guardadas.map(b => `
        <li class="plataforma-fila">
          <span class="sigla sigla-busqueda">${icono('campana')}</span>
          <span class="linea-info"><strong>${esc(nombreBusqueda(b))} · ${b.tipo === 'pieza' ? 'Piezas' : b.tipo === 'vehiculo' ? 'Carros' : 'Todo'}</strong>
            <small>${b.precioMax ? 'Hasta ' + dinero(b.precioMax) : 'Cualquier precio'} · ${b.coincidencias} ${b.coincidencias === 1 ? 'aviso' : 'avisos'}</small></span>
          <span class="fila-accion">
            <button class="boton boton-pequeno boton-suave" data-accion="usar-busqueda" data-id="${b.id}">Ver</button>
            <button class="boton boton-pequeno boton-suave" data-accion="borrar-busqueda" data-id="${b.id}">Quitar</button>
          </span>
        </li>`).join('')}</ul>` : '<p class="nota">Busca algo y toca «Avisarme si aparece algo nuevo».</p>'}
    </section>`;
}

/* ---------- Detalle de un anuncio encontrado ---------- */

function pantallaResultado() {
  const l = buscarListado(estado.datos);
  if (!l) return `${encabezado('Anuncio', true)}<main class="contenido">${estadoVacio('Este anuncio ya no está disponible.')}</main>`;
  const u = usuarioActual();
  const distancia = distanciaKm(u.sector, l.sector);
  const plataforma = buscarPlataforma(l.plataforma);

  // Compara con anuncios parecidos: mismo tipo y mismas dos primeras palabras clave
  const clave = l.palabras.split(' ').slice(0, 2).join(' ');
  const similares = leerListados().filter(x => x.tipo === l.tipo && x.palabras.startsWith(clave));
  const promedio = precioPromedio(similares);
  const diferencia = promedio ? Math.round(((l.precio - promedio) / promedio) * 100) : 0;
  const comparacion = similares.length < 2
    ? 'Es el único anuncio parecido por ahora.'
    : diferencia === 0 ? `Está en el promedio de ${similares.length} anuncios parecidos.`
      : `${Math.abs(diferencia)} % ${diferencia < 0 ? 'más barato' : 'más caro'} que el promedio de ${similares.length} anuncios parecidos (${dinero(promedio)}).`;

  const filas = [
    ['Plataforma', plataforma.nombre],
    ['Ubicación', `${l.sector}, a ${km(distancia)}`],
    ['Estado', l.condicion],
    ['Vendedor', `${l.calificacion.toFixed(1)} de 5`]
  ];
  if (l.anio) filas.push(['Año', l.anio], ['Kilometraje', `${l.km.toLocaleString('en-US')} km`]);

  return `${encabezado('Anuncio', true)}
  <main class="contenido">
    ${foto(l, 'foto foto-grande')}
    <div class="bloque">
      ${l.nuevo ? '<span class="insignia insignia-nuevo">Nuevo</span>' : ''}
      <h2 class="nombre-detalle">${esc(l.titulo)}</h2>
      <p class="precio precio-grande">${dinero(l.precio)}</p>
      <p class="comparacion ${diferencia < 0 ? 'bueno' : ''}">${comparacion}</p>
    </div>
    <dl class="datos">${filas.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>
    <button class="boton boton-principal ancho" data-accion="ver-original" data-plataforma="${plataforma.nombre}">Ver anuncio en ${plataforma.corto}</button>
    <p class="nota">Datos de ejemplo para la demostración.</p>
  </main>`;
}

/* ---------- Alertas ---------- */

function pantallaAlertas() {
  const alertas = alertasDe(usuarioActual().id);
  const contenido = alertas.length
    ? `<ul class="lista">${alertas.map(itemAlerta).join('')}</ul>`
    : estadoVacio('No tienes alertas todavía. Aquí verás cada publicación, interesado y coincidencia nueva.');
  return `${encabezado('Alertas', false, `<button class="boton-icono" data-accion="ir" data-destino="ajustes" aria-label="Ajustes de alarmas">${icono('ajustes')}</button>`)}
  <main class="contenido">${contenido}</main>
  ${barraNavegacion()}`;
}

function pantallaAjustes() {
  const u = usuarioActual();
  const a = leerAjustes(u.id);
  const permiso = ('Notification' in window) ? Notification.permission : 'no-disponible';
  const textoTelefono = {
    granted: a.telefono ? 'Activadas' : 'Permitidas, pero apagadas',
    denied: 'Bloqueadas en este navegador',
    default: 'Sin activar',
    'no-disponible': 'No disponibles en este navegador'
  }[permiso];

  const interruptor = (clave, titulo, encendido, ayuda = '') => `
    <label class="interruptor">
      <span><strong>${titulo}</strong>${ayuda ? `<small>${ayuda}</small>` : ''}</span>
      <input type="checkbox" role="switch" data-ajuste="${clave}" ${encendido ? 'checked' : ''}>
    </label>`;

  return `${encabezado('Alarmas', true)}
  <main class="contenido">
    <p class="descripcion">Elige de qué quieres enterarte y cómo te avisamos.</p>
    <h2 class="seccion-titulo">Avisarme de</h2>
    <div class="lista">${Object.entries(TIPOS_ALERTA).map(([t, texto]) => interruptor('tipo:' + t, texto, a.tipos[t])).join('')}</div>
    <h2 class="seccion-titulo">Cómo avisarme</h2>
    <div class="lista">
      ${interruptor('sonido', 'Sonido de alarma', a.sonido, 'Dos tonos cortos con cada alerta')}
      ${interruptor('telefono', 'Notificaciones del teléfono', a.telefono && permiso === 'granted', textoTelefono)}
    </div>
    <button class="boton boton-suave ancho" data-accion="probar-alarma">${icono('rayo')} Probar alarma</button>
  </main>`;
}

/* ---------- Perfil ---------- */

function pantallaPerfil() {
  const u = usuarioActual();
  const c = estado.confirmar;
  return `${encabezado('Perfil')}
  <main class="contenido">
    <div class="perfil-cabecera">
      <div class="avatar" aria-hidden="true">${esc(iniciales(u.nombre))}</div>
      <div class="perfil-datos"><strong>${esc(u.nombre)}</strong><span>${esc(u.correo)}</span></div>
    </div>
    <div class="campo">
      <label for="perfil-sector">Tu sector (para calcular distancias)</label>
      <select id="perfil-sector">${opcionesSector(u.sector)}</select>
    </div>

    <h2 class="seccion-titulo">Plataformas</h2>
    <ul class="lista">
      ${PLATAFORMAS.map(p => `<li class="plataforma-fila">${sigla(p.id)}<span class="linea-info"><strong>${p.nombre}</strong><small>${p.conexion}${p.id === 'supercarros' ? ' · solo vehículos' : ''}</small></span><span class="pill pill-publicado">Conectada (demo)</span></li>`).join('')}
    </ul>
    <p class="nota">«API oficial»: VELOZ publica directo. «Asistida»: VELOZ prepara el anuncio con fotos y texto, y lo abre listo para publicar. En esta versión todo se simula.</p>

    <div class="lista-acciones">
      <button class="boton boton-suave ancho" data-accion="ir" data-destino="ajustes">${icono('campana')} Alarmas y notificaciones</button>
      <button class="boton boton-secundario ancho" data-accion="salir">Cerrar sesión</button>
    </div>
    <h2 class="seccion-titulo">Cuenta y datos</h2>
    <div class="lista-acciones">
      <button class="boton ${c === 'eliminar-cuenta' ? 'boton-alerta' : 'boton-suave'} ancho" data-accion="eliminar-cuenta">
        ${c === 'eliminar-cuenta' ? 'Toca otra vez para eliminar tu cuenta' : 'Eliminar mi cuenta'}
      </button>
      <button class="boton ${c === 'reiniciar' ? 'boton-alerta' : 'boton-suave'} ancho" data-accion="reiniciar">
        ${c === 'reiniciar' ? 'Toca otra vez para borrar todo' : 'Restablecer datos de prueba'}
      </button>
    </div>
    <p class="nota">VELOZ 2.0 · Los datos se guardan solo en este dispositivo. <a class="enlace" href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p>
  </main>
  ${barraNavegacion()}`;
}

const PANTALLAS = {
  login: pantallaLogin,
  registro: pantallaRegistro,
  inicio: pantallaInicio,
  vender: pantallaVender,
  nueva: pantallaNueva,
  publicacion: pantallaPublicacion,
  buscar: pantallaBuscar,
  resultado: pantallaResultado,
  alertas: pantallaAlertas,
  ajustes: pantallaAjustes,
  perfil: pantallaPerfil
};

/* =========================================================
   ACCIONES
   ========================================================= */

/** Ejecuta la búsqueda y anima el progreso plataforma por plataforma. */
function ejecutarBusqueda() {
  estado.busquedaHecha = buscarAnuncios(estado.filtros, usuarioActual().sector);
  estado.busquedaGuardada = false;
  estado.buscando = true;
  estado.progreso = 0;
  pintar();
  const paso = () => {
    if (estado.pantalla !== 'buscar' || !estado.buscando) return;
    estado.progreso++;
    if (estado.progreso >= PLATAFORMAS.length) estado.buscando = false;
    pintar();
    if (estado.buscando) setTimeout(paso, 320);
  };
  setTimeout(paso, 320);
}

/** Muestra, hace sonar y notifica las alertas nuevas del usuario. */
function procesarAlertas() {
  const u = usuarioActual();
  const nuevas = tomarAlertasPendientes().filter(a => u && a.usuarioId === u.id);
  if (!nuevas.length) return;
  mostrarToast(nuevas[nuevas.length - 1].texto);
  const ajustes = leerAjustes(u.id);
  if (ajustes.sonido) sonarAlarma();
  if (ajustes.telefono) nuevas.forEach(a => notificarTelefono(a.texto));
  actualizarContadores();
}

/** Actualiza el número de alertas sin leer sin redibujar la pantalla. */
function actualizarContadores() {
  const u = usuarioActual();
  if (!u) return;
  const sinLeer = estado.pantalla === 'alertas' ? 0 : alertasSinLeer(u.id);
  document.querySelectorAll('[data-destino="alertas"]').forEach(boton => {
    let contador = boton.querySelector('.contador');
    if (!sinLeer) { if (contador) contador.remove(); return; }
    if (!contador) {
      contador = document.createElement('span');
      contador.className = 'contador';
      boton.appendChild(contador);
    }
    contador.textContent = sinLeer;
  });
}

document.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-accion]');
  if (!boton || boton.disabled) return;
  const { accion, destino, id } = boton.dataset;

  switch (accion) {
    case 'ir': ir(destino); break;
    case 'pestana': irPestana(destino); break;
    case 'volver': volver(); break;
    case 'cancelar': estado.confirmar = null; pintar(); break;

    case 'entrar-demo': {
      const r = iniciarSesion(USUARIO_DEMO.correo, CLAVE_DEMO);
      if (r.ok) irPestana('inicio');
      else mostrarToast('La cuenta de demostración no existe. Restablece los datos de prueba desde Perfil.');
      break;
    }

    case 'abrir-enlace':
      ir(boton.dataset.pantalla, id);
      break;

    case 'filtro-ventas':
      estado.filtroVentas = boton.dataset.valor;
      pintar();
      break;

    case 'ver-publicacion': ir('publicacion', id); break;
    case 'ver-resultado': ir('resultado', id); break;

    case 'reintentar':
      reintentar(id, boton.dataset.plataforma);
      mostrarToast(`Reintentando en ${buscarPlataforma(boton.dataset.plataforma).corto}…`);
      pintar();
      break;

    case 'pedir-precio':
      estado.confirmar = 'precio';
      pintar();
      document.getElementById('nuevo-precio').focus();
      break;

    case 'vendido':
      if (estado.confirmar === 'vender-' + id) {
        marcarVendida(id);
        estado.confirmar = null;
        mostrarToast('Retirando de todas las plataformas…');
      } else {
        estado.confirmar = 'vender-' + id;
      }
      pintar();
      break;

    case 'sugerencia':
      estado.filtros = { ...estado.filtros, texto: boton.dataset.texto, tipo: boton.dataset.tipo, precioMax: '', distanciaMax: '' };
      ejecutarBusqueda();
      break;

    case 'usar-busqueda': {
      const b = busquedasDe(usuarioActual().id).find(x => x.id === id);
      estado.filtros = { texto: b.texto, tipo: b.tipo, precioMax: b.precioMax || '', distanciaMax: b.distanciaMax || '', orden: 'equilibrado' };
      ejecutarBusqueda();
      break;
    }

    case 'borrar-busqueda':
      eliminarBusqueda(id);
      mostrarToast('Alarma de búsqueda eliminada');
      pintar();
      break;

    case 'guardar-busqueda':
      guardarBusqueda(estado.filtros);
      estado.busquedaGuardada = true;
      mostrarToast('Listo: te avisaremos cuando aparezca algo nuevo.');
      pintar();
      break;

    case 'ver-original':
      mostrarToast(`En la versión conectada se abre el anuncio original en ${boton.dataset.plataforma}.`);
      break;

    case 'probar-alarma':
      sonarAlarma();
      notificarTelefono('Así te avisaremos cuando pase algo importante.');
      mostrarToast('Así suena y se ve una alarma de VELOZ.');
      break;

    case 'salir':
      cerrarSesion();
      estado.busquedaHecha = null;
      irPestana('login');
      break;

    case 'eliminar-cuenta':
      if (estado.confirmar === 'eliminar-cuenta') {
        eliminarCuenta();
        mostrarToast('Tu cuenta y tus datos fueron eliminados');
        irPestana('login');
      } else {
        estado.confirmar = 'eliminar-cuenta';
        pintar();
      }
      break;

    case 'reiniciar':
      if (estado.confirmar === 'reiniciar') {
        reiniciarDatos();
        estado.busquedaHecha = null;
        mostrarToast('Datos de prueba restablecidos');
        irPestana('login');
      } else {
        estado.confirmar = 'reiniciar';
        pintar();
      }
      break;
  }
});

document.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.target;
  const datos = new FormData(formulario);
  const valores = Object.fromEntries(datos);

  switch (formulario.id) {
    case 'form-login': {
      const r = iniciarSesion(valores.correo, valores.clave);
      if (r.ok) irPestana('inicio');
      else mostrarError(formulario, r.error);
      break;
    }

    case 'form-registro': {
      const r = registrar(valores);
      if (r.ok) { mostrarToast('¡Bienvenido a VELOZ!'); irPestana('inicio'); }
      else mostrarError(formulario, r.error);
      break;
    }

    case 'form-publicar': {
      const tipo = valores.tipo;
      const titulo = valores.titulo.trim();
      const precio = Math.round(Number(valores.precio));
      const ids = datos.getAll('plataformas');
      if (titulo.length < 3) return mostrarError(formulario, 'Escribe un título, por ejemplo «Toyota Corolla 2015».');
      if (!precio || precio < 1) return mostrarError(formulario, 'Escribe un precio mayor que cero, solo números.');
      if (!ids.length) return mostrarError(formulario, 'Elige al menos una plataforma.');

      const nueva = {
        tipo, titulo, precio,
        condicion: valores.condicion,
        sector: valores.sector,
        descripcion: valores.descripcion.trim(),
        foto: estado.fotoNueva,
        emoji: EMOJI_TIPO[tipo]
      };
      if (tipo === 'vehiculo') {
        const anio = Number(valores.anio);
        const kilometros = Number(valores.km);
        if (!valores.marca.trim() || !valores.modelo.trim()) return mostrarError(formulario, 'Escribe la marca y el modelo del vehículo.');
        if (anio < 1980 || anio > new Date().getFullYear() + 1) return mostrarError(formulario, 'Revisa el año del vehículo.');
        if (valores.km === '' || kilometros < 0) return mostrarError(formulario, 'Escribe el kilometraje (solo números).');
        nueva.vehiculo = { marca: valores.marca.trim(), modelo: valores.modelo.trim(), anio, km: kilometros, transmision: valores.transmision, combustible: valores.combustible };
      }

      const pub = crearPublicacion(nueva, ids);
      if (!pub) return mostrarError(formulario, 'No hay espacio para guardar la foto. Prueba con una foto más pequeña.');
      mostrarToast(`Publicando en ${ids.length} plataformas a la vez…`);
      estado.historial = [{ pantalla: 'vender', datos: null }];
      abrir('publicacion', pub.id);
      break;
    }

    case 'form-precio': {
      const precio = Math.round(Number(valores.precio));
      if (!precio || precio < 1) return mostrarError(formulario, 'Escribe un precio mayor que cero.');
      cambiarPrecio(estado.datos, precio);
      estado.confirmar = null;
      pintar();
      procesarAlertas();
      break;
    }

    case 'form-buscar':
      estado.filtros = {
        texto: valores.texto.trim(),
        tipo: valores.tipo,
        precioMax: valores.precioMax,
        distanciaMax: valores.distanciaMax,
        orden: valores.orden
      };
      document.activeElement.blur(); // cierra el teclado del teléfono
      ejecutarBusqueda();
      break;
  }
});

document.addEventListener('change', (evento) => {
  const el = evento.target;
  const u = usuarioActual();

  if (el.id === 'foto') {
    leerImagen(el.files[0], url => {
      estado.fotoNueva = url;
      document.getElementById('vista-foto').innerHTML = `<img src="${url}" alt="Vista previa de la foto">`;
    });
  }

  if (el.id === 'foto-pub') {
    const id = el.dataset.id;
    leerImagen(el.files[0], url => {
      if (!agregarFotoPublicacion(id, url)) { mostrarToast('No hay espacio para esa foto. Prueba con una más pequeña.'); return; }
      buscarPublicacion(id).plataformas.filter(pl => pl.estado === 'error').forEach(pl => reintentar(id, pl.id));
      mostrarToast('Foto agregada. Reintentando…');
      pintar();
    });
  }

  if (el.form && el.form.id === 'form-publicar') {
    if (el.name === 'tipo') ajustarFormularioTipo(el.value);
    if (el.name === 'plataformas') actualizarContadorPlataformas();
  }

  if (el.id === 'perfil-sector') {
    actualizarUsuario({ sector: el.value });
    estado.busquedaHecha = null; // las distancias cambian
    mostrarToast(`Sector cambiado a ${el.value}`);
  }

  if (el.dataset.ajuste) {
    const ajustes = leerAjustes(u.id);
    const [clave, tipo] = el.dataset.ajuste.split(':');
    if (clave === 'tipo') ajustes.tipos[tipo] = el.checked;
    if (clave === 'sonido') { ajustes.sonido = el.checked; if (el.checked) sonarAlarma(); }
    if (clave === 'telefono') {
      if (el.checked) {
        pedirPermisoNotificaciones().then(permitido => {
          const a = leerAjustes(u.id);
          a.telefono = permitido;
          guardarAjustes(u.id, a);
          mostrarToast(permitido ? 'Notificaciones del teléfono activadas' : 'El navegador no dio permiso para notificaciones.');
          pintar();
        });
        return;
      }
      ajustes.telefono = false;
    }
    guardarAjustes(u.id, ajustes);
  }
});

/* =========================================================
   INICIO DE LA APP
   ========================================================= */

function registrarServiceWorker() {
  // Permite instalar la app, abrirla sin internet y mostrar notificaciones
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* no disponible aquí */ });
  }
}

function iniciarApp() {
  iniciarDatos();
  estado.pantalla = usuarioActual() ? 'inicio' : 'login';
  pintar();

  // Cada 2 segundos: avanzar la simulación y disparar alarmas
  setInterval(() => {
    if (!usuarioActual()) return;
    const cambioPublicaciones = simularPublicaciones();
    const cambioBusquedas = simularBusquedas();
    procesarAlertas();
    const puedeRedibujar = PANTALLAS_VIVAS.includes(estado.pantalla) && estado.confirmar !== 'precio' && !campoActivo();
    if ((cambioPublicaciones || cambioBusquedas) && puedeRedibujar) pintar();
    else actualizarContadores();
  }, 2000);

  registrarServiceWorker();
}

iniciarApp();
