/* =========================================================
   app.js — Pantallas y navegación de RavLoz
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
  progreso: 0,
  fotoContenido: null,  // foto elegida para un contenido nuevo
  escribiendo: null,    // id del contenido que la IA está escribiendo
  progresoIA: 0
};

const PANTALLAS_SIN_SESION = ['login', 'registro'];
// Pantallas sin formularios: se pueden redibujar cuando llega una alerta
const PANTALLAS_VIVAS = ['inicio', 'vender', 'publicacion', 'alertas', 'crear', 'contenido'];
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
  if (pantalla === 'nuevo-contenido') estado.fotoContenido = null;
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
  rayo: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  chispa: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>'
};

function icono(nombre) {
  return `<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre]}</svg>`;
}

/* ---------- Piezas que se repiten ---------- */

/**
 * Encabezado. Izquierda: «Volver» en pantallas internas, el título
 * en las pestañas y el logo en Inicio. Derecha: un botón opcional.
 */
const LOGO_MARCA = '<svg class="logo-marca" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(-2 -3)"><defs><clipPath id="krlz"><rect x="-30" y="-40.00" width="160" height="70.07" transform="skewY(-12)"/><rect x="-30" y="33.07" width="160" height="12.00" transform="skewY(-12)"/><rect x="-30" y="48.07" width="160" height="11.50" transform="skewY(-12)"/><rect x="-30" y="62.57" width="160" height="15.50" transform="skewY(-12)"/><rect x="-30" y="81.07" width="160" height="78.93" transform="skewY(-12)"/></clipPath><clipPath id="hrlz"><path clip-rule="evenodd" d="M-50 -50H150V150H-50Z M59.79 45.00 L44.52 45.00 L52.22 63.70 L39.38 63.70 L76.50 110.51 L77.54 109.99 L69.40 78.90 L82.85 78.90 L59.79 45.00Z"/></clipPath></defs><g clip-path="url(#krlz)"><g clip-path="url(#hrlz)"><g fill="none" stroke="#F5EFEC" stroke-linejoin="miter" stroke-miterlimit="8"><path d="M30 16V84" stroke-width="13"/><path d="M30 22.5H55a14.5 14.5 0 0 1 0 29H36" stroke-width="13"/></g></g></g><path fill="#E11D2E" d="M58.10 48.20 L49.30 48.20 L57.00 66.90 L46.00 66.90 L71.30 98.80 L65.25 75.70 L76.80 75.70Z"/></g></svg>';

function encabezado(titulo, conVolver = false, derecha = '') {
  let izquierda = `<p class="logo">${LOGO_MARCA}<b>Rav<span>L</span>oz</b></p>`;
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
  const pestanas = [['inicio', 'Inicio', 'inicio'], ['vender', 'Vender', 'vender'], ['crear', 'Crear', 'chispa'], ['buscar', 'Buscar', 'buscar'], ['alertas', 'Alertas', 'campana']];
  const actual = { nueva: 'vender', publicacion: 'vender', resultado: 'buscar', ajustes: 'alertas', 'nuevo-contenido': 'crear', contenido: 'crear' }[estado.pantalla] || estado.pantalla;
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

const ETIQUETA_ALERTA = { publicacion: 'Publicación', interes: 'Interesado', busqueda: 'Búsqueda', precio: 'Precio', venta: 'Venta', contenido: 'Contenido' };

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
      <p class="logo logo-grande">${LOGO_MARCA}<b>Rav<span>L</span>oz</b></p>
      <p class="ceja-login">Rápido como un rayo</p>
      <p class="lema">Publícalo una vez y que aparezca en todas. Busca en todas. Te avisamos de todo.</p>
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
      <p class="nota">Correo: demo@ravloz.do · Contraseña: ravloz123</p>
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
  const vistas = vistasDelMes(u.id);

  return `${encabezado('', false, `<button class="avatar-mini" data-accion="ir" data-destino="perfil" aria-label="Tu perfil">${esc(iniciales(u.nombre))}</button>`)}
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
      <button class="accion-grande accion-ia accion-ancha" data-accion="pestana" data-destino="crear">
        ${icono('chispa')}
        <span class="accion-titulo">Crear con IA</span>
        <span class="accion-texto">Escribe una idea y la IA la publica en ${REDES.length} apps a la vez.</span>
      </button>
    </div>
    <div class="metricas metricas-4">
      <button class="metrica" data-accion="pestana" data-destino="vender"><strong>${activas.length}</strong><span>Publicaciones activas</span></button>
      <button class="metrica" data-accion="pestana" data-destino="vender"><strong>${interesados}</strong><span>Interesados</span></button>
      <button class="metrica" data-accion="pestana" data-destino="crear"><strong data-vista="mes">${compacto(vistas)}</strong><span>Vistas de tu contenido</span></button>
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
  return `${encabezado('Perfil', true)}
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
    <h2 class="seccion-titulo">Redes para contenido</h2>
    <ul class="lista">
      ${REDES.map(r => `<li class="plataforma-fila">${siglaRed(r.id)}<span class="linea-info"><strong>${r.nombre}</strong><small>${r.conexion}</small></span><span class="pill pill-publicado">Conectada (demo)</span></li>`).join('')}
    </ul>
    <p class="nota">«API oficial»: RavLoz publica directo. «Asistida»: RavLoz prepara el anuncio o el contenido y lo abre listo para publicar. En esta versión todo se simula.</p>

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
    <p class="nota">RavLoz 3.1 · Los datos se guardan solo en este dispositivo. <a class="enlace" href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p>
  </main>
  ${barraNavegacion()}`;
}

/* ---------- Crear con IA ---------- */

function siglaRed(idRed, estadoRed = '') {
  const r = buscarRed(idRed);
  const clase = estadoRed && estadoRed !== 'listo' ? 'sigla-' + estadoRed : '';
  return `<span class="sigla ${clase}" title="${esc(r.nombre)}${estadoRed ? ': ' + ESTADOS_RED[estadoRed] : ''}">${r.sigla}</span>`;
}

function tarjetaContenido(c) {
  const cuenta = contarRedes(c);
  const resumen = c.estado === 'borrador'
    ? 'Borrador · textos listos para revisar'
    : cuenta.pendiente ? `Publicando en ${c.redes.length} apps…` : `${compacto(vistasContenido(c))} vistas en ${cuenta.publicado} ${cuenta.publicado === 1 ? 'app' : 'apps'}`;
  return `<button class="tarjeta-pub" data-accion="ver-contenido" data-id="${c.id}">
    ${foto(c, 'foto foto-mini')}
    <span class="linea-info">
      <span class="nombre-producto">${esc(c.titulo)}</span>
      <span class="siglas">${c.redes.map(r => siglaRed(r.id, r.estado)).join('')}</span>
      <span class="detalle" ${c.estado === 'publicado' && !cuenta.pendiente ? `data-vista="tarjeta:${c.id}"` : ''}>${resumen}</span>
    </span>
  </button>`;
}

const NOTA_DEMO_IA = '<p class="nota nota-demo">Modo demostración: los textos los escribe una IA de prueba dentro del teléfono y las vistas se simulan. En la versión real se usan las APIs oficiales de cada red.</p>';

function pantallaCrear() {
  const u = usuarioActual();
  const vistas = vistasDelMes(u.id);
  const cobro = cobroDelMes(vistas);
  const lista = contenidosDe(u.id);
  return `${encabezado('Crear con IA')}
  <main class="contenido">
    <section class="resultados-mes" aria-live="polite">
      <p class="etiqueta">Resultados de este mes</p>
      <div class="cifras">
        <div><strong data-vista="mes">${compacto(vistas)}</strong><span>vistas generadas</span></div>
        <div><strong data-vista="cobro">${dinero(cobro)}</strong><span>cobro por resultados</span></div>
      </div>
      <div class="barra-tope" role="img" aria-label="Cobro del mes: ${dinero(cobro)} de un tope de ${dinero(COBRO.topeMes)}"><i data-vista="barra" style="width:${Math.round(cobro / COBRO.topeMes * 100)}%"></i></div>
      <p class="nota">${dinero(COBRO.porMil)} por cada 1,000 vistas. Las primeras ${COBRO.gratisPorMes.toLocaleString('en-US')} del mes son gratis y nunca pagas más de ${dinero(COBRO.topeMes)}. Precios propuestos.</p>
    </section>
    <button class="accion-grande accion-ia" data-accion="ir" data-destino="nuevo-contenido">
      ${icono('chispa')}
      <span class="accion-titulo">Nuevo contenido</span>
      <span class="accion-texto">Escribe una idea y la IA la adapta a ${REDES.length} apps.</span>
    </button>
    <h2 class="seccion-titulo">Tus contenidos</h2>
    ${lista.length ? `<div class="lista">${lista.map(tarjetaContenido).join('')}</div>` : estadoVacio('Todavía no has creado contenido.')}
    ${NOTA_DEMO_IA}
  </main>
  ${barraNavegacion()}`;
}

function pantallaNuevoContenido() {
  return `${encabezado('Nuevo contenido', true)}
  <main class="contenido">
    <form id="form-contenido" class="formulario" novalidate>
      <div class="campo">
        <label for="c-idea">Tu idea</label>
        <textarea id="c-idea" name="idea" maxlength="280" placeholder="Ej.: Llegaron gomas nuevas para Corolla y Civic, con instalación incluida" required></textarea>
        <small class="ayuda">La IA la convierte en un texto distinto para cada app.</small>
      </div>
      <div class="dos-columnas">
        <div class="campo">
          <label for="c-producto">Producto (opcional)</label>
          <input id="c-producto" name="producto" type="text" maxlength="60" placeholder="Gomas R16">
        </div>
        <div class="campo">
          <label for="c-precio">Precio (opcional)</label>
          <input id="c-precio" name="precio" type="number" inputmode="numeric" min="1" step="1" placeholder="4500">
        </div>
      </div>
      <fieldset class="campo">
        <legend>Objetivo</legend>
        <div class="segmento">
          ${Object.entries(OBJETIVOS).map(([k, t], i) => `<label><input type="radio" name="objetivo" value="${k}" ${i === 0 ? 'checked' : ''}><span>${t}</span></label>`).join('')}
        </div>
      </fieldset>
      <div class="campo">
        <label for="c-tono">Tono</label>
        <select id="c-tono" name="tono">${Object.entries(TONOS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
      </div>
      <div class="campo">
        <span class="etiqueta-campo">Foto (opcional)</span>
        <label class="subir-foto">
          <input id="foto-contenido" type="file" accept="image/*" class="oculto-visual">
          <span id="vista-foto-contenido" class="vista-foto">${icono('camara')}<span>Toca para elegir una foto</span></span>
        </label>
        <small class="ayuda">Instagram, TikTok y YouTube necesitan una foto o un video.</small>
      </div>
      <fieldset class="campo">
        <legend>Publicar en</legend>
        <div class="opciones">
          ${REDES.map(r => `<label class="opcion">
            <input type="checkbox" name="redes" value="${r.id}" checked>
            ${siglaRed(r.id)}
            <span><strong>${r.nombre}</strong><small>${r.formato} · ${r.conexion}</small></span>
          </label>`).join('')}
        </div>
      </fieldset>
      <p class="error" hidden></p>
      <button class="boton boton-principal ancho" type="submit">${icono('chispa')}<span>Escribir con IA para <span id="contador-redes">${REDES.length}</span> apps</span></button>
    </form>
  </main>`;
}

/** Actualiza en su lugar los números de vistas (sin redibujar la pantalla). */
function actualizarVistas() {
  const u = usuarioActual();
  if (!u) return;
  const vistasMes = vistasDelMes(u.id);
  const cobro = cobroDelMes(vistasMes);
  document.querySelectorAll('[data-vista]').forEach(el => {
    const [clave, id, red] = el.dataset.vista.split(':');
    const c = id && buscarContenido(id);
    if (clave === 'mes') el.textContent = compacto(vistasMes);
    else if (clave === 'cobro') el.textContent = dinero(cobro);
    else if (clave === 'barra') el.style.width = Math.round(cobro / COBRO.topeMes * 100) + '%';
    else if (!c) return;
    else if (clave === 'total') el.textContent = vistasContenido(c).toLocaleString('en-US');
    else if (clave === 'aporte') el.textContent = dinero(aporteContenido(c));
    else if (clave === 'red') el.textContent = `${vistasRed(c, c.redes.find(r => r.id === red)).toLocaleString('en-US')} vistas`;
    else if (clave === 'tarjeta') { const n = contarRedes(c).publicado; el.textContent = `${compacto(vistasContenido(c))} vistas en ${n} ${n === 1 ? 'app' : 'apps'}`; }
  });
}

/** Muestra a la IA «escribiendo» una red tras otra. */
function animarEscritura(id) {
  estado.escribiendo = id;
  estado.progresoIA = 0;
  pintar();
  const total = buscarContenido(id).redes.length;
  const paso = () => {
    if (estado.escribiendo !== id) return;
    estado.progresoIA++;
    if (estado.progresoIA >= total) estado.escribiendo = null;
    if (estado.pantalla === 'contenido') pintar();
    if (estado.escribiendo) setTimeout(paso, 380);
  };
  setTimeout(paso, 380);
}

function tarjetaTexto(c, idRed, conCopiar) {
  const r = buscarRed(idRed);
  const texto = c.textos[idRed];
  return `<article class="texto-red">
    <div class="texto-red-cab">
      ${siglaRed(idRed)}
      <span class="linea-info"><strong>${r.nombre}</strong><small>${r.formato} · ${texto.length} caracteres</small></span>
      ${conCopiar ? `<button class="boton-icono" data-accion="copiar-texto" data-id="${c.id}" data-red="${idRed}" aria-label="Copiar texto para ${r.nombre}">${icono('copiar')}</button>` : ''}
    </div>
    <p class="texto-ia">${esc(texto)}</p>
  </article>`;
}

function pantallaContenido() {
  const c = buscarContenido(estado.datos);
  if (!c) return `${encabezado('Contenido', true)}<main class="contenido">${estadoVacio('Este contenido ya no existe.')}</main>`;
  const cabecera = `<div class="cabecera-pub">
      ${foto(c, 'foto foto-media')}
      <div class="bloque">
        <h2 class="nombre-detalle">${esc(c.titulo)}</h2>
        ${c.precio ? `<p class="precio precio-grande">${dinero(c.precio)}</p>` : ''}
        <p class="detalle">${OBJETIVOS[c.objetivo]} · Tono ${TONOS[c.tono].toLowerCase()}</p>
      </div>
    </div>`;

  // 1. La IA está escribiendo
  if (estado.escribiendo === c.id) {
    return `${encabezado('Contenido', true)}
    <main class="contenido">
      ${cabecera}
      <section class="progreso-busqueda" aria-live="polite">
        <h2 class="seccion-titulo">La IA está escribiendo para cada app…</h2>
        <ul class="lista">
          ${c.redes.map((r, i) => {
            const clase = i < estado.progresoIA ? 'listo' : i === estado.progresoIA ? 'activo' : '';
            const texto = i < estado.progresoIA ? 'Listo' : i === estado.progresoIA ? 'Escribiendo…' : 'En espera';
            return `<li class="progreso-fila ${clase}">${siglaRed(r.id)}<span>${buscarRed(r.id).nombre}</span><span class="progreso-texto">${texto}</span></li>`;
          }).join('')}
        </ul>
      </section>
    </main>`;
  }

  // 2. Borrador: revisar los textos y publicar
  if (c.estado === 'borrador') {
    return `${encabezado('Contenido', true)}
    <main class="contenido">
      ${cabecera}
      <section class="estado-pub"><p class="pill pill-cola">Borrador</p><p class="nota">Revisa lo que escribió la IA para cada app. Puedes copiar cualquier texto o pedir otra versión.</p></section>
      <h2 class="seccion-titulo">Textos de la IA</h2>
      <div class="lista">${c.redes.map(r => tarjetaTexto(c, r.id, true)).join('')}</div>
      <div class="lista-acciones">
        <button class="boton boton-suave ancho" data-accion="regenerar" data-id="${c.id}">${icono('chispa')} Escribir otra versión</button>
        <button class="boton boton-principal ancho" data-accion="publicar-contenido" data-id="${c.id}">Publicar en ${c.redes.length} apps a la vez</button>
      </div>
      ${NOTA_DEMO_IA}
    </main>`;
  }

  // 3. Publicado: estado por app, vistas y cobro
  const cuenta = contarRedes(c);
  const total = vistasContenido(c);
  const resumen = cuenta.pendiente
    ? `<p class="pill pill-publicando">Publicando</p><p class="nota">Subiendo a ${c.redes.length} apps a la vez…</p>`
    : `<p class="pill pill-publicado">Publicado en ${cuenta.publicado} de ${c.redes.length}</p>
       <p class="total-vistas" data-vista="total:${c.id}">${total.toLocaleString('en-US')}</p>
       <p class="nota">vistas en total · suma <span data-vista="aporte:${c.id}">${dinero(aporteContenido(c))}</span> al cobro por resultados (${dinero(COBRO.porMil)} por cada 1,000)</p>`;
  const filas = c.redes.map(r => {
    const red = buscarRed(r.id);
    let accion = '';
    if (r.estado === 'error') {
      accion = red.requiereFoto && !c.foto
        ? `<label class="boton boton-pequeno boton-secundario">${icono('camara')} Agregar foto<input id="foto-cont-pub" data-id="${c.id}" type="file" accept="image/*" class="oculto-visual"></label>`
        : `<button class="boton boton-pequeno boton-secundario" data-accion="reintentar-red" data-id="${c.id}" data-red="${r.id}">Reintentar</button>`;
    }
    const detalle = r.estado === 'publicado' ? `${vistasRed(c, r).toLocaleString('en-US')} vistas` : r.estado === 'error' ? esc(r.error) : r.estado === 'publicando' ? 'Subiendo…' : 'Esperando su turno';
    return `<li class="plataforma-fila">
      ${siglaRed(r.id, r.estado)}
      <span class="linea-info"><strong>${red.nombre}</strong><small ${r.estado === 'publicado' ? `data-vista="red:${c.id}:${r.id}"` : ''}>${detalle}</small></span>
      <span class="pill pill-${r.estado}">${ESTADOS_RED[r.estado]}</span>
      ${accion ? `<span class="fila-accion">${accion}</span>` : ''}
    </li>`;
  }).join('');

  return `${encabezado('Contenido', true)}
  <main class="contenido">
    ${cabecera}
    <section class="estado-pub" aria-live="polite">${resumen}</section>
    <h2 class="seccion-titulo">Apps</h2>
    <ul class="lista">${filas}</ul>
    <h2 class="seccion-titulo">Textos publicados</h2>
    <div class="lista">${c.redes.map(r => tarjetaTexto(c, r.id, true)).join('')}</div>
    ${NOTA_DEMO_IA}
  </main>`;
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
  perfil: pantallaPerfil,
  crear: pantallaCrear,
  'nuevo-contenido': pantallaNuevoContenido,
  contenido: pantallaContenido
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
    case 'ver-contenido': ir('contenido', id); break;

    case 'regenerar':
      regenerarTextos(id);
      animarEscritura(id);
      break;

    case 'publicar-contenido': {
      const n = publicarContenido(id);
      if (n) mostrarToast(`Publicando en ${n} apps a la vez…`);
      pintar();
      break;
    }

    case 'reintentar-red':
      reintentarRed(id, boton.dataset.red);
      pintar();
      break;

    case 'copiar-texto': {
      const c = buscarContenido(id);
      const texto = c && c.textos[boton.dataset.red];
      const red = buscarRed(boton.dataset.red);
      if (!texto) break;
      const listo = () => mostrarToast(`Texto para ${red.nombre} copiado`);
      if (navigator.clipboard) navigator.clipboard.writeText(texto).then(listo, () => mostrarToast('No se pudo copiar. Mantén presionado el texto para copiarlo.'));
      else mostrarToast('Mantén presionado el texto para copiarlo.');
      break;
    }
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
      mostrarToast('Así suena y se ve una alarma de RavLoz.');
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
      if (r.ok) { mostrarToast('¡Bienvenido a RavLoz!'); irPestana('inicio'); }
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

    case 'form-contenido': {
      const idea = valores.idea.trim();
      const ids = datos.getAll('redes');
      const precio = valores.precio === '' ? 0 : Math.round(Number(valores.precio));
      if (idea.length < 10) return mostrarError(formulario, 'Cuenta tu idea con un poco más de detalle (mínimo 10 letras).');
      if (valores.precio !== '' && (!precio || precio < 1)) return mostrarError(formulario, 'El precio debe ser mayor que cero, o déjalo vacío.');
      if (!ids.length) return mostrarError(formulario, 'Elige al menos una app.');
      const c = crearContenido({ idea, producto: valores.producto.trim(), precio, objetivo: valores.objetivo, tono: valores.tono, foto: estado.fotoContenido }, ids);
      if (!c) return mostrarError(formulario, 'No hay espacio para guardar la foto. Prueba con una foto más pequeña.');
      document.activeElement.blur();
      estado.historial = [{ pantalla: 'crear', datos: null }];
      estado.pantalla = 'contenido';
      estado.datos = c.id;
      window.scrollTo(0, 0);
      animarEscritura(c.id);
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

  if (el.id === 'foto-contenido') {
    leerImagen(el.files[0], url => {
      estado.fotoContenido = url;
      document.getElementById('vista-foto-contenido').innerHTML = `<img src="${url}" alt="Vista previa de la foto">`;
    });
  }

  if (el.id === 'foto-cont-pub') {
    const id = el.dataset.id;
    leerImagen(el.files[0], url => {
      if (!agregarFotoContenido(id, url)) { mostrarToast('No hay espacio para esa foto. Prueba con una más pequeña.'); return; }
      buscarContenido(id).redes.filter(r => r.estado === 'error').forEach(r => reintentarRed(id, r.id));
      mostrarToast('Foto agregada. Reintentando…');
      pintar();
    });
  }

  if (el.form && el.form.id === 'form-contenido' && el.name === 'redes') {
    document.getElementById('contador-redes').textContent = document.querySelectorAll('#form-contenido input[name="redes"]:checked').length;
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
    const cambioContenidos = simularContenidos();
    procesarAlertas();
    const puedeRedibujar = PANTALLAS_VIVAS.includes(estado.pantalla) && estado.confirmar !== 'precio' && !campoActivo();
    if ((cambioPublicaciones || cambioBusquedas || cambioContenidos.estado) && puedeRedibujar) pintar();
    else {
      actualizarContadores();
      if (cambioContenidos.vistas) actualizarVistas(); // solo los números, sin redibujar
    }
  }, 2000);

  registrarServiceWorker();
}

iniciarApp();
