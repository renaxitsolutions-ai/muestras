// Demo para Impulsa tu Liderazgo RD · TheRojas AI Agency
// Servidor sin frameworks: sirve la página y una API JSON.
// Guarda en PostgreSQL si existe DATABASE_URL; si no, en memoria (se pierde al reiniciar).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QR = require('qrcode');
const makeMail = require('./mail');
const { certificado } = require('./cert');
let mail;

const PORT = process.env.PORT || 3000;
const TEAM_CODE = process.env.TEAM_CODE || '';
const KINDS = ['apps', 'st', 'letters', 'contacts', 'tasks', 'config', 'mails', 'teamterms', 'jornadas'];
const DEFAULT_DOCS = ['Carta de motivación', 'Certificado de estudios'];
const PAGE = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
const LOGOS = Object.fromEntries(['logo', 'logo-claro', 'logo-simbolo', 'logo-marca'].map(n => ['/' + n + '.png', fs.readFileSync(path.join(__dirname, 'public', n + '.png'))]));

/* ---------- términos y condiciones con la política de datos (borrador; lo aprueba la fundación) ---------- */
// Base: Ley 172-13, art. 5 (informar antes de recoger y consentimiento libre, expreso y consciente), art. 79 (menores: Ley 136-03)
// y art. 80 (datos fuera del país). Es un borrador: no está revisado por un abogado. Si cambia el texto, sube la versión.
const TERMINOS_V = 'v3-borrador-2026-12-23';
const TERMINOS_FECHA = '23 de diciembre de 2026';
const contactoDatos = () => ((typeof TX !== 'undefined' && TX.contacto) || process.env.DATOS_CONTACTO || '').trim();
function terminos() {
  const c = contactoDatos();
  const contacto = c ? `escribiendo a ${c}` : 'pidiéndoselo a la fundación por sus canales oficiales';
  return { version: TERMINOS_V, fecha: TERMINOS_FECHA, titulo: 'Términos y condiciones', secciones: [
    ['1. Quién ofrece este sistema', 'La Fundación Impulsa tu Liderazgo RD ofrece este sistema de postulación y seguimiento del diplomado «Yo Emprendedor». TheRojas AI Agency lo construye y lo opera por encargo de la fundación, y solo usa los datos para que el sistema funcione.'],
    ['2. Para qué sirve', 'Para postularte al diplomado, enviar tus documentos, seguir el estado de tu solicitud y, si te admiten, llevar tus notas, tu asistencia y tus cartas de recomendación.'],
    ['3. Qué te pedimos', 'Que tus datos sean verdaderos y estén al día. Que los documentos que subas sean tuyos o tengas permiso para enviarlos. Que no subas datos de otras personas sin su permiso ni uses el sistema para algo distinto a postularte.'],
    ['4. Postularte no garantiza la admisión', 'La fundación revisa cada postulación y decide quién entra. Enviar el formulario no te asegura un cupo.'],
    ['5. Qué datos recogemos', 'Tu nombre, correo, teléfono, provincia, centro educativo, modalidad, por qué quieres el diplomado y los documentos que subas. Si eres menor de edad, también el nombre y el contacto de tu padre, madre o tutor. Si te admiten, tus notas, tu asistencia y tus cartas.'],
    ['6. Para qué los usamos y quién los ve', 'Solo para el diplomado: revisar tu postulación, escribirte sobre ella y darte seguimiento. Los ve el equipo de la fundación y quien opera el sistema. No se venden ni se dan a otras empresas para publicidad.'],
    ['7. Dónde se guardan', 'En servidores en Estados Unidos. Los correos salen por un servicio externo de envío. Al aceptar, autorizas que tus datos se guarden y se envíen fuera de la República Dominicana para esto.'],
    ['8. Cuánto tiempo y cómo borrarlos', `Se guardan mientras la fundación los necesite para el diplomado. Puedes pedir verlos, corregirlos o borrarlos cuando quieras, ${contacto}. Si los borras antes de que termine el proceso, la fundación ya no podrá revisar tu postulación.`],
    ['9. Si tienes menos de 18 años', 'Tu padre, tu madre o tu tutor tiene que autorizar tu postulación. Por eso te pedimos su nombre, su parentesco y cómo contactarle.'],
    ['10. Correos y avisos', `Te escribiremos sobre tu postulación y, si te admiten, cuando tu nota o tu asistencia bajen del mínimo. Si no quieres recibir esos correos, ${c ? 'escribe a ' + c : 'pídeselo a la fundación por sus canales oficiales'}.`],
    ['11. Si el sistema falla', 'Es una versión de prueba: puede cambiar, detenerse o reiniciarse. Guarda una copia de tus documentos. Si algo se pierde, la fundación te avisará cómo enviarlo de nuevo. Nada de esto limita los derechos que te da la ley.'],
    ['12. Cambios a estos términos', 'Cada versión lleva un número y una fecha. Si cambian en algo importante, te pediremos que los aceptes de nuevo.'],
    ['13. Ley que aplica', 'Estos términos se rigen por las leyes de la República Dominicana, entre ellas la Ley 172-13 sobre protección de datos personales y la Ley 136-03 sobre niños, niñas y adolescentes.'],
    ['14. Contacto', c ? `Para cualquier pregunta sobre estos términos o tus datos, escribe a ${c}.` : 'Para cualquier pregunta sobre estos términos o tus datos, comunícate con la fundación por sus canales oficiales.']
  ] };
}
const avisoTexto = () => { const t = terminos(); return `${t.titulo} · ${t.version} · ${t.fecha}\n` + t.secciones.map(([a, b]) => `${a}\n${b}`).join('\n\n'); };
const EQUIPO_V = 'equipo-v1-2026-12-23';
const EQUIPO_TEXTO = 'Me comprometo a mantener en reserva los datos de postulantes, estudiantes y contactos; a usarlos solo para el trabajo de la fundación; a no copiarlos ni compartirlos fuera de ella; a no compartir el código de acceso, y a avisar a la fundación si creo que alguien los vio sin permiso.';
// Valida la aceptación que manda el formulario y devuelve lo que se guarda en la ficha, o un error.
function leerConsent(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  if (c.acepta !== true) return { error: 'Para enviar tu postulación tienes que aceptar los Términos y condiciones.' };
  if (c.mayor !== true && c.mayor !== false) return { error: 'Dinos si tienes 18 años o más.' };
  const out = { version: TERMINOS_V, fecha: new Date().toISOString(), texto: avisoTexto(), mayor: c.mayor };
  if (!c.mayor) {
    const t = c.tutor && typeof c.tutor === 'object' ? c.tutor : {};
    const tutor = { nombre: clip(t.nombre, 80), parentesco: clip(t.parentesco, 30), contacto: clip(t.contacto, 100) };
    if (tutor.nombre.length < 3 || !tutor.parentesco || tutor.contacto.length < 6) return { error: 'Como tienes menos de 18 años, escribe el nombre, el parentesco y el teléfono o correo de tu padre, madre o tutor.' };
    if (c.tutorAutoriza !== true) return { error: 'Confirma que tu padre, madre o tutor leyó los términos y te autorizó.' };
    out.tutor = tutor; out.tutorAutoriza = true;
  }
  return { consent: out };
}

/* ---------- almacenamiento ---------- */
let store;
async function makeStore() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes('render.com') ? { rejectUnauthorized: false } : false });
    await pool.query('CREATE TABLE IF NOT EXISTS itl_items (kind text NOT NULL, id text NOT NULL, data jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (kind, id))');
    // Copia de seguridad, una sola vez, de todo lo que había antes de la versión 2 (postulaciones, documentos, estudiantes...).
    // Queda en la misma base, en la tabla itl_copia_v1, para poder volver atrás si algo sale mal.
    await pool.query('CREATE TABLE IF NOT EXISTS itl_copia_v1 AS SELECT * FROM itl_items');
    await pool.query('CREATE TABLE IF NOT EXISTS itl_copia_v2b AS SELECT * FROM itl_items'); // segunda copia, antes del arreglo del 29 dic
    const cc = await pool.query("SELECT kind, count(*)::int AS n, count(*) FILTER (WHERE (data->>'ejemplo') IS DISTINCT FROM 'true')::int AS reales FROM itl_copia_v1 GROUP BY kind ORDER BY kind");
    console.log('Copia de antes de la v2 (itl_copia_v1): ' + (cc.rows.map(r => `${r.kind} ${r.n} (${r.reales} reales)`).join(', ') || 'vacía'));
    return {
      mode: 'postgres',
      async list(kind) { const r = await pool.query('SELECT data FROM itl_items WHERE kind=$1 ORDER BY updated DESC', [kind]); return r.rows.map(x => x.data); },
      async get(kind, id) { const r = await pool.query('SELECT data FROM itl_items WHERE kind=$1 AND id=$2', [kind, id]); return r.rows[0]?.data || null; },
      async put(kind, obj) { await pool.query('INSERT INTO itl_items(kind,id,data,updated) VALUES($1,$2,$3,now()) ON CONFLICT (kind,id) DO UPDATE SET data=EXCLUDED.data, updated=now()', [kind, obj.id, obj]); },
      async del(kind, id) { await pool.query('DELETE FROM itl_items WHERE kind=$1 AND id=$2', [kind, id]); },
      async count() { const r = await pool.query('SELECT count(*)::int AS n FROM itl_items'); return r.rows[0].n; },
      async clear() { await pool.query('DELETE FROM itl_items'); },
      async cleanup() { await pool.query("DELETE FROM itl_items WHERE (data->>'ejemplo')='true' OR (data->>'nombre') LIKE 'Prueba Interna%'"); },
      async purge() { await pool.query("DELETE FROM itl_items WHERE kind='apps' AND (data->>'nombre') LIKE 'Prueba Interna%'"); await pool.query("DELETE FROM itl_items WHERE kind='files' AND (data->>'appId') NOT IN (SELECT id FROM itl_items WHERE kind='apps')"); }
    };
  }
  const m = new Map();
  const k = kind => { if (!m.has(kind)) m.set(kind, new Map()); return m.get(kind); };
  return {
    mode: 'memoria',
    async list(kind) { return [...k(kind).values()].reverse(); },
    async get(kind, id) { return k(kind).get(id) || null; },
    async put(kind, obj) { k(kind).delete(obj.id); k(kind).set(obj.id, obj); },
    async del(kind, id) { k(kind).delete(id); },
    async count() { let n = 0; for (const v of m.values()) n += v.size; return n; },
    async clear() { m.clear(); },
    async purge() { const apps = k('apps'); for (const [id, o] of [...apps]) if (String(o.nombre || '').startsWith('Prueba Interna')) apps.delete(id); const f = k('files'); for (const [id, o] of [...f]) if (!apps.has(o.appId)) f.delete(id); },
    async cleanup() { for (const v of m.values()) for (const [id, o] of [...v]) if (o.ejemplo === true || String(o.nombre || '').startsWith('Prueba Interna')) v.delete(id); }
  };
}

/* ---------- datos de ejemplo ---------- */
const uid = () => crypto.randomBytes(5).toString('hex');
const iso = d => { const x = new Date(d.getTime() - 4 * 3600e3); return x.toISOString().slice(0, 10); }; // hora de RD
const ago = n => iso(new Date(Date.now() - n * 864e5));
const ahead = n => iso(new Date(Date.now() + n * 864e5));
const COHORTE = 'Yo Emprendedor 2027';
const COHORTE_ACTUAL = 'Yo Emprendedor 2026';
const CURSOS = ['Liderazgo', 'Oratoria', 'Emprendimiento', 'Inteligencia emocional'];
const first = n => n.split(' ')[0];

// Textos que el equipo cambia solo desde «Ajustes» (config 'textos'). Lo que no esté guardado usa estos.
// {nombre} es el primer nombre del postulante y {faltan} los documentos que faltan.
const TEXTOS_DEF = {
  etiqueta: 'Diplomado «Yo Emprendedor» · Postulaciones 2027',
  titulo: 'Postúlate a «Yo Emprendedor» desde tu celular',
  presentacion: 'El Diplomado de Liderazgo y Emprendimiento de la Fundación Impulsa tu Liderazgo RD, junto al MINERD: liderazgo, oratoria, emprendimiento e inteligencia emocional. Lo que envíes aquí le llega de verdad al equipo de la fundación.',
  dato1: '300', dato1txt: 'graduados en la edición 2025',
  dato2: '120', dato2txt: 'horas de formación',
  sobre: 'Para estudiantes de secundaria de las modalidades Técnico-Profesional y Artes, y del programa PREPARA. Los proyectos finales trabajan salud, medioambiente y bienestar social. Datos de la edición 2025, según la prensa.',
  pasos: 'Te postulas desde el celular.\nTu solicitud le aparece al equipo en su panel, al momento.\nEl equipo la revisa y te admite. Cada cambio te deja un mensaje en «Mi solicitud».\nSi te admiten, se abre tu ficha de estudiante y desde ahí puedes pedir una carta de recomendación.',
  cohorte: 'Yo Emprendedor 2027',
  abiertas: 'si',
  cerrado: 'Las postulaciones están cerradas por ahora. Cuando abra la próxima cohorte lo vas a ver aquí.',
  m_recibida: 'Hola {nombre}, recibimos tu postulación al diplomado «Yo Emprendedor». Te avisaremos cuando la empecemos a revisar.',
  m_faltan: 'Hola {nombre}, para completar tu postulación nos falta: {faltan}. Puedes subirlo desde «Mi solicitud».',
  m_docsok: 'Gracias, {nombre}. Recibimos tus documentos; tu postulación ya está completa.',
  m_revision: 'Hola {nombre}, tu postulación ya está en revisión. Si falta algún documento te escribimos.',
  m_prueba: 'Hola {nombre}, como parte de tu postulación tienes una prueba corta de 5 preguntas. Entra aquí para hacerla: {enlace}',
  m_pruebaok: 'Gracias, {nombre}. Recibimos tu prueba. El equipo la revisará y te escribirá.',
  m_entrevista: 'Hola {nombre}, pasaste a la etapa de entrevista. El equipo te escribirá para acordar el día y la hora.',
  m_espera: 'Hola {nombre}, tu postulación quedó en lista de espera. Si se libera un cupo, te avisamos.',
  m_jornada: '¡Felicidades, {nombre}! Aprobaste el taller «{taller}». Aquí puedes bajar tu certificado: {enlace}',
  m_admitida: '¡Felicidades, {nombre}! Fuiste admitido(a) al diplomado «Yo Emprendedor». El equipo te escribirá con los próximos pasos.',
  m_noadmitida: 'Hola {nombre}, gracias por postularte. En esta cohorte no pudimos darte un cupo. Te avisaremos cuando abra la próxima.',
  c_ciudad: 'Santo Domingo',
  c_firma: '',
  c_org: 'Impulsa tu Liderazgo RD',
  contacto: '',
  pie: 'Lo que envíes le llega al equipo de la fundación; los registros marcados «ejemplo» son inventados. Moodle y WhatsApp están simulados. Los correos de la solicitud le llegan al postulante; los de notas, asistencia y recordatorios van al correo de prueba.'
};
const TEXTOS_MAX = { presentacion: 600, sobre: 600, pasos: 900, cerrado: 400, pie: 400, contacto: 160 };
let TX = { ...TEXTOS_DEF };
async function cargarTextos() { const c = await store.get('config', 'textos'); TX = { ...TEXTOS_DEF, ...((c && c.vals) || {}) }; }
function limpiarTextos(vals) {
  const out = {};
  for (const k of Object.keys(TEXTOS_DEF)) {
    if (!vals || typeof vals[k] !== 'string') continue;
    let v = vals[k].replace(/\r/g, '').trim().slice(0, TEXTOS_MAX[k] || (k.startsWith('m_') ? 500 : 160));
    if (k === 'abiertas') v = v === 'no' ? 'no' : 'si';
    if (k === 'dato1' || k === 'dato2') v = v.replace(/[^0-9]/g, '').slice(0, 6);
    if (v === TEXTOS_DEF[k]) continue;
    if (!v && !['c_firma', 'contacto', 'dato1', 'dato2'].includes(k)) continue;
    out[k] = v;
  }
  return out;
}
const plantilla = (k, a, f) => String(TX[k] || TEXTOS_DEF[k]).replace(/\{nombre\}/g, first(a.nombre)).replace(/\{faltan\}/g, (f || []).join(', '));

/* ---------- bancos de preguntas (prueba de admisión y jornadas) ---------- */
// Formato que escribe el equipo: una pregunta por bloque, separados por una línea en blanco.
// La primera línea es la pregunta; las otras, las opciones; la correcta empieza con *.
function parseBanco(texto) {
  const errores = []; const out = [];
  String(texto || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).forEach((b, i) => {
    const l = b.split('\n').map(x => x.trim()).filter(Boolean);
    const q = l[0].replace(/^\d+[.)]\s*/, ''); const ops = l.slice(1).map(x => x.replace(/^[-•]\s*/, ''));
    const ok = ops.findIndex(x => x.startsWith('*'));
    if (ops.length < 2) errores.push(`La pregunta ${i + 1} necesita al menos 2 opciones.`);
    else if (ok < 0 || ops.filter(x => x.startsWith('*')).length > 1) errores.push(`En la pregunta ${i + 1}, marca una sola respuesta correcta con *.`);
    else out.push({ n: i, q: q.slice(0, 300), ops: ops.map(x => x.replace(/^\*\s*/, '').slice(0, 200)), ok });
  });
  return { preguntas: out, errores };
}
const BANCO_PRUEBA_DEF = `¿Qué es lo primero que hace un emprendedor antes de vender un producto?
- Pedir un préstamo
* Conocer qué necesita su cliente
- Copiar a la competencia

Un líder que escucha a su equipo...
* Toma mejores decisiones
- Pierde autoridad
- Trabaja más lento

¿Qué significa trabajar en equipo?
- Que cada uno haga lo suyo sin hablar
* Unir esfuerzos por una misma meta
- Que el líder haga todo

Si un proyecto falla, lo mejor es...
- Abandonarlo para siempre
- Culpar a otros
* Aprender del error y ajustar

¿Para qué sirve un presupuesto?
* Para planificar ingresos y gastos
- Para gastar más
- Solo para empresas grandes

La inteligencia emocional ayuda a...
- Esconder lo que sentimos
* Reconocer y manejar nuestras emociones
- Ganar siempre las discusiones

¿Qué es la oratoria?
- Escribir cartas formales
* El arte de hablar en público con claridad
- Memorizar discursos de otros`;
const TALLERES_DEF = [
  { id: 'liderazgo', nombre: 'Liderazgo juvenil', activo: true, preguntas: `Un buen líder...
* Da el ejemplo
- Manda sin explicar
- Evita los problemas

¿Qué hace un líder cuando su equipo se equivoca?
- Lo regaña en público
* Ayuda a buscar una solución
- Hace como que no pasó

Liderar es sobre todo...
- Tener un cargo
* Inspirar y servir a otros
- Ser el más popular

¿Qué valor es clave en un líder?
* La honestidad
- La rapidez
- La suerte

Para tomar una buena decisión, un líder...
- Decide solo y rápido
* Escucha y analiza las opciones
- Espera que otro decida

Un líder se comunica...
- Solo cuando hay problemas
* De forma clara y respetuosa
- Gritando para que lo oigan

¿Qué es la responsabilidad?
* Cumplir con lo que te comprometes
- Hacer lo que quieras
- Delegar todo` },
  { id: 'emprendimiento', nombre: 'Emprende desde cero', activo: true, preguntas: `¿Qué es un emprendimiento?
* Una idea que se convierte en negocio o proyecto
- Un empleo en una empresa grande
- Un préstamo bancario

Antes de lanzar un producto conviene...
- Gastar en publicidad
* Probarlo con clientes reales
- Esperar a tenerlo perfecto

¿Qué es la ganancia?
- Todo el dinero que entra
* Lo que queda después de restar los costos
- El precio del producto

Un cliente satisfecho...
* Vuelve y recomienda
- No importa
- Siempre pide descuento

¿Qué es un plan de negocios?
- Un permiso del gobierno
* Un documento que guía cómo funcionará el negocio
- Una lista de compras

La innovación es...
* Hacer algo nuevo o mejor
- Copiar exacto lo que hay
- Bajar los precios

¿Para qué sirven las redes sociales en un negocio?
- Solo para entretenerse
* Para darse a conocer y hablar con clientes
- No sirven` }
];
async function bancos() {
  const c = (await store.get('config', 'bancos')) || {};
  const prueba = parseBanco(c.prueba != null ? c.prueba : BANCO_PRUEBA_DEF).preguntas;
  const talleres = (Array.isArray(c.talleres) ? c.talleres : TALLERES_DEF).map(t => ({ ...t, lista: parseBanco(t.preguntas).preguntas }));
  return { prueba, pruebaTexto: c.prueba != null ? c.prueba : BANCO_PRUEBA_DEF, talleres, ejemplo: !c.f };
}
// Saca n preguntas al azar: primero las que la persona no ha visto; si no alcanzan, completa con las vistas.
const mezclar = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const azar = (arr, n, evitar = []) => mezclar([...mezclar(arr.filter(x => !evitar.includes(x.n))), ...mezclar(arr.filter(x => evitar.includes(x.n)))].slice(0, n));
const sinRespuesta = qs => qs.map(x => ({ q: x.q, ops: x.ops }));
const baseUrl = req => (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || ('https://' + (req.headers.host || ''))).replace(/\/$/, '');
// Mayúsculas: nombres con cada palabra en mayúscula (menos de, del, la...), y frases que empiezan con mayúscula.
const MENORES = ['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'di'];
const nombrePropio = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase().split(' ').map((w, i) => i > 0 && MENORES.includes(w) ? w : w.replace(/(^|[-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())).join(' ');
const frase = s => String(s || '').trim().replace(/(^|[.!?¡¿]\s+)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
const MSG = {
  faltan: (a, f) => plantilla('m_faltan', a, f),
  docsOk: a => plantilla('m_docsok', a),
  recibida: a => plantilla('m_recibida', a),
  revision: a => plantilla('m_revision', a),
  admitida: a => plantilla('m_admitida', a),
  noadmitida: a => plantilla('m_noadmitida', a)
};

const SEED_VERSION = 4;
async function seed() {
  if (!(await store.get('config', 'docs'))) await store.put('config', { id: 'docs', ejemplo: true, docs: DEFAULT_DOCS });
  await store.put('config', { id: 'seed', version: SEED_VERSION });
  // Postulaciones de ejemplo para la cohorte que viene (2027). Nombres inventados.
  const apps = [
    ['Ana Lucía Peña Rosario', 'Santo Domingo Este', 'Politécnico de ejemplo, Santo Domingo Este', 'Técnico-Profesional', 'Coordino el grupo de jóvenes de mi parroquia y quiero aprender oratoria y a liderar un proyecto para el barrio.', 'revision', 2, false],
    ['José Ramón Féliz Medina', 'La Vega', 'Liceo de ejemplo, La Vega', 'PREPARA', 'Trabajo en el colmado de mi familia y quiero aprender a emprender mi propio negocio.', 'revision', 3, true],
    ['Yokasta Mejía Báez', 'San Cristóbal', 'Politécnico de ejemplo, San Cristóbal', 'Técnico-Profesional', 'Quiero perder el miedo a hablar en público y armar un proyecto de medioambiente con mis compañeros.', 'recibida', 1, false],
    ['Mariela Santos Guzmán', 'Distrito Nacional', 'Liceo de Artes de ejemplo, Distrito Nacional', 'Artes', 'Soy voluntaria en mi junta de vecinos y quiero liderar un proyecto de bienestar social.', 'admitida', 8, false],
    ['Kelvin Ureña Almonte', 'Puerto Plata', 'Liceo de ejemplo, Puerto Plata', 'Técnico-Profesional', 'Me gustaría representar a mi liceo y aprender a manejar mis emociones bajo presión.', 'noadmitida', 9, false]
  ];
  let i = 0;
  for (const [nombre, provincia, ocupacion, modalidad, motivo, estado, d, inc] of apps) {
    const a = { id: uid(), token: uid(), ejemplo: true, nombre, correo: first(nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + '@ejemplo.com', tel: '809-555-01' + (10 + i++), provincia, ocupacion, modalidad, motivo, docs: inc ? { 'Carta de motivación': 'carta_motivacion.pdf' } : { 'Carta de motivación': 'carta_motivacion.pdf', 'Certificado de estudios': 'certificado_estudios.pdf' }, faltan: inc ? ['Certificado de estudios'] : [], estado, fecha: ago(d), visto: true, log: [{ f: ago(d), tx: MSG.recibida({ nombre }) }] };
    if (inc) a.log.push({ f: ago(d), tx: MSG.faltan(a, a.faltan) });
    if (estado !== 'recibida') a.log.push({ f: ago(Math.max(d - 1, 0)), tx: MSG.revision(a) });
    if (estado === 'admitida' || estado === 'noadmitida') a.log.push({ f: ago(Math.max(d - 3, 0)), tx: MSG[estado](a) });
    await store.put('apps', a);
  }
  // Dos postulaciones de ejemplo en las etapas nuevas: una con la prueba hecha y otra en entrevista.
  const bk = await bancos();
  for (const [nombre, provincia, estado, puntos, nota] of [['Daniela Marte Rosario', 'Santiago', 'prueba', 4, ''], ['Brayan Alcántara Díaz', 'San Pedro de Macorís', 'entrevista', 5, 'Habla con seguridad y ya organizó una feria en su liceo. Preguntar si puede los sábados.']]) {
    const a = { id: uid(), token: uid(), ejemplo: true, nombre, correo: first(nombre).toLowerCase() + '@ejemplo.com', tel: '809-555-01' + (10 + i++), provincia, ocupacion: `Liceo de ejemplo, ${provincia}`, modalidad: 'Técnico-Profesional', motivo: 'Quiero aprender a liderar un proyecto en mi comunidad.', estado, fecha: ago(6), log: [], docs: {}, faltan: [], visto: true };
    for (const d of DEFAULT_DOCS) a.docs[d] = 'ejemplo.pdf';
    a.log.push({ f: ago(6), tx: MSG.recibida(a) }, { f: ago(5), tx: MSG.revision(a) }, { f: ago(4), tx: plantilla('m_prueba', a).replace(/\{enlace\}/g, '(enlace a su prueba)') });
    const qs = bk.prueba.slice(0, 5); const det = qs.map((x, j) => ({ q: x.q, elegida: x.ops[j < puntos ? x.ok : (x.ok + 1) % x.ops.length], correcta: x.ops[x.ok], bien: j < puntos }));
    a.prueba = { f: new Date(Date.now() - 3 * 864e5).toISOString(), puntos, total: 5, detalle: det };
    a.log.push({ f: ago(3), tx: plantilla('m_pruebaok', a) });
    if (estado === 'entrevista') { a.log.push({ f: ago(2), tx: plantilla('m_entrevista', a) }); a.notas = [{ etapa: 'revision', quien: 'Equipo (ejemplo)', f: ago(5), tx: 'Documentos completos y claros.' }, { etapa: 'entrevista', quien: 'Diana (ejemplo)', f: ago(1), tx: nota }]; a.entrevista = { quien: 'Diana (ejemplo)', fecha: ago(1), reco: 'si' }; }
    await store.put('apps', a);
  }
  // Participantes de ejemplo de las Jornadas.
  const jor = [['Ámbar Lorenzo Pichardo', 'liderazgo', 'Liceo de ejemplo, Santo Domingo Norte', '10-04', [3, 5]], ['Carlos Manuel Taveras', 'liderazgo', 'Liceo de ejemplo, Santo Domingo Norte', '10-04', [5]], ['Génesis Ozuna Matos', 'emprendimiento', 'Politécnico de ejemplo, Boca Chica', '10-06', [4, 4, 5]], ['Luis Miguel Aybar', 'emprendimiento', 'Politécnico de ejemplo, Boca Chica', '10-06', [2]], ['Nicole Paredes Ramírez', 'liderazgo', 'Politécnico de ejemplo, Boca Chica', '10-06', [5]]];
  for (const [nombre, taller, centro, distrito, intentos] of jor) {
    const t = TALLERES_DEF.find(x => x.id === taller); const ok = intentos[intentos.length - 1] === 5; const f = ago(2);
    await store.put('jornadas', { id: uid() + uid(), token: uid(), ejemplo: true, nombre, correo: first(nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + '@ejemplo.com', tel: '', centro, provincia: 'Santo Domingo', distrito, taller, tallerNombre: t.nombre, creado: new Date(Date.now() - 2 * 864e5).toISOString(), intentos: intentos.map(p => ({ f: new Date(Date.now() - 2 * 864e5).toISOString(), puntos: p, total: 5, ids: [] })), aprobado: ok, fAprobado: ok ? f : undefined, folio: ok ? 'J-EJEMPLO-' + crypto.randomBytes(2).toString('hex').toUpperCase() : undefined });
  }
  // Estudiantes de la cohorte en curso (2026), con notas y asistencia de ejemplo.
  const st = [
    ['Luis Alberto Castillo Peña', [85, 80, 78, 88], 91, 'Media'], ['Rosa Elena Jiménez Ureña', [97, 95, 98, 94], 100, 'Alta'],
    ['Pedro Antonio Reyes Cabrera', [70, 74, 68, 72], 78, 'Baja'], ['Carolina Mejía Santana', [88, 91, 86, 93], 94, 'Alta'],
    ['Jonathan Paulino De la Cruz', [79, 83, 81, 0], 85, 'Media'], ['Wanda Polanco Herrera', [90, 87, 92, 89], 97, 'Alta'],
    ['Rafael Encarnación Vólquez', [65, 72, 70, 0], 72, 'Baja'], ['Esmeralda Rosario Tavárez', [92, 88, 95, 90], 96, 'Alta']
  ].map(([nombre, n, asistencia, participacion], i) => ({ id: uid(), ejemplo: true, proyecto: ['Salud', 'Medioambiente', 'Bienestar social'][i % 3], nombre, cohorte: COHORTE_ACTUAL, notas: CURSOS.map((curso, i) => ({ curso, nota: n[i] || null })), asistencia, participacion, sync: ago(0) }));
  for (const s of st) await store.put('st', s);
  await store.put('letters', { id: uid(), sid: st[1].id, ejemplo: true, pidio: 'Rosa Elena Jiménez Ureña (para una beca universitaria)', firmo: 'Directora de la fundación (ejemplo)', fecha: ago(12), estado: 'entregada', entrega: ago(10), texto: '' });
  await store.put('letters', { id: uid(), sid: st[3].id, ejemplo: true, pidio: 'Carolina Mejía Santana (para un empleo)', firmo: '', fecha: ago(1), estado: 'borrador', entrega: '', texto: '' });
  // Contactos de ejemplo: nombres inventados, sin cifras.
  const contacts = [
    ['Cooperativa Unidos por el Futuro (ejemplo)', 'Donante', 'Patrocina becas del diplomado'],
    ['Ministerio de Educación (MINERD)', 'Aliado', 'Aliado del diplomado «Yo Emprendedor»; el historial es de ejemplo'],
    ['Ing. Manuel Cruz Taveras', 'Donante', 'Donante individual, aporta cada año'],
    ['Politécnico de ejemplo, Santo Domingo Este', 'Aliado', 'Centro de la modalidad Técnico-Profesional que refiere estudiantes'],
    ['Lic. Laura Vásquez Ortiz', 'Voluntario', 'Facilitadora del curso de comunicación'],
    ['Andrés Núñez Brito', 'Voluntario', 'Apoyo en logística de eventos'],
    ['Empresa Tecnológica del Caribe (ejemplo)', 'Donante', 'Interesada en patrocinar el proyecto comunitario'],
    ['Esmeralda Rosario Tavárez', 'Estudiante', COHORTE_ACTUAL]
  ].map(([nombre, tipo, nota], i) => ({ id: uid(), ejemplo: true, nombre, tipo, nota, hist: [{ f: ago(20 - i * 2), tx: i % 2 ? 'Reunión de seguimiento' : 'Llamada de presentación' }] }));
  for (const c of contacts) await store.put('contacts', c);
  const tasks = [[0, 'Enviar el informe de becas del trimestre', ahead(2)], [2, 'Llamar para agradecer la donación', ago(1)], [6, 'Enviar la presentación del proyecto comunitario', ahead(5)], [4, 'Confirmar la fecha del próximo taller', ahead(1)], [1, 'Enviar al distrito la lista de inscritos', ahead(10)]];
  for (const [ci, tx, vence] of tasks) await store.put('tasks', { id: uid(), ejemplo: true, cid: contacts[ci].id, tx, vence, done: false });
}

async function reqDocs() { const c = await store.get('config', 'docs'); return (c && Array.isArray(c.docs) ? c.docs : DEFAULT_DOCS).slice(0, 8); }
function cleanDocs(raw) { const o = {}; if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [k, v] of Object.entries(raw).slice(0, 10)) { const kk = clip(k, 60), vv = clip(v, 80); if (kk && vv) o[kk] = vv; } else if (Array.isArray(raw)) raw.slice(0, 5).forEach((v, i) => { const vv = clip(v, 80); if (vv) o['Documento ' + (i + 1)] = vv; }); return o; }

/* ---------- archivos de la demo (solo los ve el equipo) ---------- */
const FILE_MAX = 3 * 1024 * 1024; // 3 MB por archivo
const FILE_TYPES = { 'application/pdf': b => b.slice(0, 4).toString() === '%PDF', 'image/jpeg': b => b[0] === 0xff && b[1] === 0xd8, 'image/png': b => b.slice(0, 4).toString('hex') === '89504e47', 'image/webp': b => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' };
// Guarda los archivos que vienen como { nombreDoc: { name, type, data(base64) } } y devuelve { nombreDoc: nombreArchivo }.
async function saveFiles(a, raw) {
  const out = {}; a._malos = 0; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  a.files = a.files && typeof a.files === 'object' ? a.files : {};
  for (const [k, v] of Object.entries(raw).slice(0, 10)) {
    if (!v || typeof v !== 'object') continue;
    const doc = clip(k, 60), name = clip(v.name, 80), type = clip(v.type, 40);
    if (!doc || !name || !FILE_TYPES[type] || typeof v.data !== 'string') continue;
    const buf = Buffer.from(v.data, 'base64');
    if (!buf.length || buf.length > FILE_MAX || !FILE_TYPES[type](buf)) { a._malos++; continue; }
    const f = { id: uid() + uid(), appId: a.id, doc, name, type, size: buf.length, data: buf.toString('base64'), fecha: iso(new Date()) };
    await store.put('files', f);
    a.files[doc] = { id: f.id, type, size: f.size };
    out[doc] = name;
  }
  return out;
}

// Correos de ejemplo (dominio @ejemplo.com, que nunca recibe correo) y un recordatorio de donación de ejemplo.
// No toca postulaciones, estudiantes ni contactos reales.
async function mailSeed() {
  if (await store.get('config', 'mailseed')) return;
  const sin = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/);
  for (const s of await store.list('st')) if (s.ejemplo && !s.correo) { const w = sin(s.nombre).filter(x => !['de', 'la', 'del'].includes(x)); s.correo = `${w[0]}.${w[Math.max(1, w.length - 2)] || ''}@ejemplo.com`; await store.put('st', s); }
  const contacts = await store.list('contacts');
  for (const c of contacts) if (c.ejemplo && !c.correo && c.tipo !== 'Estudiante') { c.correo = `${sin(c.nombre).filter(x => !['ing', 'lic', 'ejemplo', 'de', 'del', 'la', 'el', 'por'].includes(x)).slice(0, 2).join('.')}@ejemplo.com`; await store.put('contacts', c); }
  const coop = contacts.find(c => c.ejemplo && /Cooperativa Unidos/.test(c.nombre));
  if (coop && !(await store.list('tasks')).some(t => t.recordar && t.cid === coop.id)) await store.put('tasks', { id: uid(), ejemplo: true, cid: coop.id, tx: 'Aporte para las becas del trimestre', recordar: true, recordatorio: 'su aporte para las becas del primer trimestre de 2027', vence: ahead(2), done: false });
  await store.put('config', { id: 'mailseed', v: 1 });
}
// Las postulaciones de ejemplo (inventadas) quedan marcadas como autorizadas, para que el panel señale solo las reales sin autorización.
async function consentSeed() {
  if (await store.get('config', 'consentseed')) return;
  for (const a of await store.list('apps')) if (a.ejemplo && !a.consent) { a.consent = { version: TERMINOS_V, fecha: new Date().toISOString(), texto: 'Registro de ejemplo (inventado).', mayor: true, ejemplo: true }; await store.put('apps', a); }
  await store.put('config', { id: 'consentseed', v: 1 });
}

/* ---------- utilidades HTTP ---------- */
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = (req, max = 100e3) => new Promise((ok, bad) => { let b = ''; req.on('data', c => { b += c; if (b.length > max) { bad(new Error('grande')); req.destroy(); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(e); } }); });
const isTeam = req => TEAM_CODE && crypto.timingSafeEqual(crypto.createHash('sha256').update(String(req.headers['x-team'] || '')).digest(), crypto.createHash('sha256').update(TEAM_CODE).digest());
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const normNombre = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const hits = new Map(); // límite sencillo de envíos por IP
// Las jornadas se hacen en grupo desde la misma red (un liceo, un salón): el límite por IP es mucho más alto.
const jhits = new Map();
const jlimited = req => { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0]; const now = Date.now(); const h = (jhits.get(ip) || []).filter(t => now - t < 3600e3); h.push(now); jhits.set(ip, h); if (jhits.size > 5000) jhits.clear(); return h.length > 20000; };
const limited = req => { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0]; const now = Date.now(); const h = (hits.get(ip) || []).filter(t => now - t < 3600e3); h.push(now); hits.set(ip, h); if (hits.size > 5000) hits.clear(); return h.length > 120; };
const publicApp = a => ({ id: a.id, nombre: a.nombre, estado: a.estado, fecha: a.fecha, log: a.log, faltan: a.faltan || [], docs: a.docs && !Array.isArray(a.docs) ? a.docs : {}, autorizado: !!(a.consent && a.consent.version), prueba: a.estado === 'prueba' && !a.prueba ? 'pendiente' : (a.prueba ? 'hecha' : '') });

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  if (req.method === 'GET' && (p === '/' || p === '/index.html')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(PAGE); }
  if (req.method === 'GET' && LOGOS[p]) { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' }); return res.end(LOGOS[p]); }
  if (p === '/salud') return send(res, 200, { ok: true, guardado: store.mode });
  if (req.method === 'GET' && p === '/qr.svg') {
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
    const link = `${proto}://${req.headers.host}/`;
    const svg = await QR.toString(link, { type: 'svg', margin: 2, width: 512, color: { dark: '#161b33', light: '#ffffff' } });
    const h = { 'content-type': 'image/svg+xml', 'cache-control': 'no-cache' };
    if (url.searchParams.has('descargar')) h['content-disposition'] = 'attachment; filename="qr-postulacion-impulsa.svg"';
    res.writeHead(200, h); return res.end(svg);
  }
  if (req.method === 'GET' && (p === '/terminos' || p === '/terminos/')) { res.writeHead(302, { location: '/#terminos' }); return res.end(); }
  if (req.method === 'GET' && p === '/api/public/config') return send(res, 200, { docs: await reqDocs(), terminos: terminos(), equipo: { version: EQUIPO_V, texto: EQUIPO_TEXTO }, textos: TX, textosDef: TEXTOS_DEF, talleres: (await bancos()).talleres.filter(t => t.activo && t.lista.length >= 5).map(t => ({ id: t.id, nombre: t.nombre })) });

  // ----- público: postulantes -----
  if (req.method === 'POST' && p === '/api/public/apply') {
    if (limited(req)) return send(res, 429, { error: 'Demasiados envíos seguidos. Intenta en un rato.' });
    if (TX.abiertas === 'no') return send(res, 403, { error: TX.cerrado || TEXTOS_DEF.cerrado });
    const b = await body(req, 9e6).catch(() => null);
    if (!b) return send(res, 413, { error: 'Los archivos pesan demasiado. Cada uno puede pesar hasta 3 MB.' });
    const a = { id: uid(), token: crypto.randomBytes(12).toString('hex'), nombre: nombrePropio(clip(b.nombre, 80)), correo: clip(b.correo, 100).toLowerCase(), tel: clip(b.tel, 30), provincia: clip(b.provincia, 40), ocupacion: clip(b.ocupacion, 80), modalidad: clip(b.modalidad, 40), motivo: frase(clip(b.motivo, 1200)), docs: {}, estado: 'recibida', fecha: iso(new Date()), creado: new Date().toISOString(), visto: false, log: [] };
    if (!a.nombre || !a.correo || !a.tel || !a.ocupacion || !a.motivo) return send(res, 400, { error: 'Faltan datos.' });
    const cs = leerConsent(b.consent); if (cs.error) return send(res, 400, { error: cs.error });
    a.consent = cs.consent;
    const strs = {}; if (b.docs && typeof b.docs === 'object' && !Array.isArray(b.docs)) for (const [k, v] of Object.entries(b.docs)) if (typeof v === 'string') strs[k] = v;
    a.docs = Object.assign(cleanDocs(strs), await saveFiles(a, b.docs));
    delete a._malos;
    a.log.push({ f: a.fecha, k: 'recibida', tx: MSG.recibida(a) });
    a.faltan = (await reqDocs()).filter(d => !a.docs[d]);
    if (a.faltan.length) a.log.push({ f: a.fecha, k: 'faltan', tx: MSG.faltan(a, a.faltan) });
    await store.put('apps', a);
    mail.postulacion(a, a.log).catch(e => console.error('correo', e));
    return send(res, 200, { id: a.id, token: a.token });
  }
  if (p === '/api/public/me' || p === '/api/public/letter' || p === '/api/public/docs' || p === '/api/public/consent' || p === '/api/public/prueba') {
    const b = req.method === 'POST' ? await body(req, p === '/api/public/docs' ? 9e6 : 100e3).catch(() => null) : Object.fromEntries(url.searchParams);
    if (!b) return send(res, 413, { error: 'Los archivos pesan demasiado. Cada uno puede pesar hasta 3 MB.' });
    const a = await store.get('apps', clip(b.id, 40));
    if (!a || !b.token || a.token !== b.token) return send(res, 404, { error: 'No encontramos esa postulación.' });
    const logAntes = (a.log || []).length;
    if (p === '/api/public/docs' && req.method === 'POST' && b.borrar) {
      // El postulante quita uno de sus propios documentos (la postulación ya se comprobó con su token).
      const doc = clip(b.borrar, 60);
      if (!a.docs || Array.isArray(a.docs) || !(doc in a.docs)) return send(res, 400, { error: 'Ese documento ya no está.' });
      delete a.docs[doc];
      if (a.files && a.files[doc]) { await store.del('files', a.files[doc].id); delete a.files[doc]; }
      a.faltan = (await reqDocs()).filter(d => !a.docs[d]);
      a.log.push({ f: iso(new Date()), k: 'quito', tx: `Quitaste «${doc}». Puedes subirlo de nuevo cuando quieras.` });
      await store.put('apps', a);
    } else if (p === '/api/public/prueba' && req.method === 'POST') {
      // Prueba de admisión: 5 preguntas al azar del banco; se guardan con la postulación y se califican aquí.
      if (a.prueba) return send(res, 200, { hecha: true });
      if (a.estado !== 'prueba') return send(res, 400, { error: 'Tu postulación no tiene una prueba pendiente.' });
      if (!Array.isArray(b.respuestas)) {
        if (!a.pruebaPend) { const bk = await bancos(); if (bk.prueba.length < 5) return send(res, 400, { error: 'La prueba todavía no está lista. Vuelve más tarde.' }); a.pruebaPend = { f: new Date().toISOString(), qs: azar(bk.prueba, 5) }; await store.put('apps', a); }
        return send(res, 200, { preguntas: sinRespuesta(a.pruebaPend.qs) });
      }
      if (!a.pruebaPend) return send(res, 400, { error: 'Abre la prueba otra vez.' });
      const det = a.pruebaPend.qs.map((x, i) => ({ q: x.q, elegida: x.ops[Number(b.respuestas[i])] ?? '', correcta: x.ops[x.ok], bien: Number(b.respuestas[i]) === x.ok }));
      a.prueba = { f: new Date().toISOString(), puntos: det.filter(d => d.bien).length, total: det.length, detalle: det };
      delete a.pruebaPend; a.visto = false;
      a.log.push({ f: iso(new Date()), k: 'pruebaok', tx: plantilla('m_pruebaok', a) });
      await store.put('apps', a);
      mail.postulacion(a, a.log.slice(logAntes)).catch(e => console.error('correo', e));
      return send(res, 200, { hecha: true });
    } else if (p === '/api/public/consent' && req.method === 'POST') {
      // Para postulaciones que entraron antes del aviso: la persona lo acepta desde «Mi solicitud».
      if (a.consent && a.consent.version) return send(res, 400, { error: 'Ya aceptaste los Términos y condiciones.' });
      const cs = leerConsent(b.consent); if (cs.error) return send(res, 400, { error: cs.error });
      a.consent = cs.consent;
      a.log.push({ f: iso(new Date()), tx: 'Gracias. Quedó guardada tu aceptación de los Términos y condiciones.' });
      await store.put('apps', a);
    } else if (p === '/api/public/docs' && req.method === 'POST') {
      if (limited(req)) return send(res, 429, { error: 'Demasiados envíos seguidos.' });
      if (!(a.consent && a.consent.version)) return send(res, 400, { error: 'Antes de subir documentos, acepta los Términos y condiciones que están en esta pantalla.' });
      const strs = {}; if (b.docs && typeof b.docs === 'object' && !Array.isArray(b.docs)) for (const [k, v] of Object.entries(b.docs)) if (typeof v === 'string') strs[k] = v;
      const nuevos = Object.assign(cleanDocs(strs), await saveFiles(a, b.docs));
      const malos = a._malos; delete a._malos;
      if (!Object.keys(nuevos).length) return send(res, 400, { error: malos ? 'Ese archivo no es un PDF ni una foto válida, o pesa más de 3 MB.' : 'Elige al menos un archivo.' });
      a.docs = Object.assign(a.docs && !Array.isArray(a.docs) ? a.docs : {}, nuevos);
      const antes = (a.faltan || []).length;
      a.faltan = (await reqDocs()).filter(d => !a.docs[d]);
      a.docsNuevos = true; a.visto = false;
      if (antes && !a.faltan.length) a.log.push({ f: iso(new Date()), k: 'docsok', tx: MSG.docsOk(a) });
      else if (a.faltan.length) a.log.push({ f: iso(new Date()), k: 'faltan', tx: MSG.faltan(a, a.faltan) });
      await store.put('apps', a);
    }
    if ((a.log || []).length > logAntes) mail.postulacion(a, a.log.slice(logAntes)).catch(e => console.error('correo', e));
    const st = (await store.list('st')).find(s => s.appId === a.id) || null;
    if (p === '/api/public/letter' && req.method === 'POST') {
      if (!st) return send(res, 400, { error: 'Solo los estudiantes admitidos pueden pedir cartas.' });
      if (limited(req)) return send(res, 429, { error: 'Demasiados envíos seguidos.' });
      await store.put('letters', { id: uid(), sid: st.id, pidio: `${st.nombre} (para ${clip(b.para, 40) || 'otro motivo'})`, firmo: '', fecha: iso(new Date()), estado: 'borrador', entrega: '', texto: '', nueva: true });
    }
    const letters = st ? (await store.list('letters')).filter(l => l.sid === st.id).map(l => ({ id: l.id, fecha: l.fecha, estado: l.estado })) : [];
    return send(res, 200, { app: publicApp(a), st: st && { cohorte: st.cohorte, notas: st.notas, asistencia: st.asistencia, participacion: st.participacion }, letters });
  }

  // ----- público: jornadas (taller, 5 preguntas y certificado) -----
  if (req.method === 'GET' && p === '/api/public/certificado') {
    const [id, tk] = String(url.searchParams.get('c') || '').split('.');
    const r = id && await store.get('jornadas', clip(id, 40));
    if (!r || !tk || r.token !== tk || !r.aprobado) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('No encontramos ese certificado.'); }
    const pdf = certificado({ nombre: r.nombre, taller: r.tallerNombre, fecha: r.fAprobado, folio: r.folio, centro: r.centro, ciudad: TX.c_ciudad, organizacion: TX.c_org ? 'Fundación ' + String(TX.c_org).replace(/^Fundaci[oó]n /i, '') : '' });
    const nom = ('Certificado ' + r.nombre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '_');
    res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-disposition': `${url.searchParams.get('bajar') ? 'attachment' : 'inline'}; filename="${nom}.pdf"` });
    return res.end(pdf);
  }
  if (p.startsWith('/api/public/jornada/') && req.method === 'POST') {
    if (jlimited(req)) return send(res, 429, { error: 'Hay demasiadas personas a la vez desde esta red. Espera un minuto e intenta de nuevo.' });
    const b = await body(req).catch(() => null); if (!b) return send(res, 400, { error: 'Dato inválido.' });
    const bk = await bancos();
    if (p === '/api/public/jornada/inicio') {
      const t = bk.talleres.find(x => x.id === b.taller && x.activo);
      if (!t) return send(res, 400, { error: 'Elige un taller de la lista.' });
      if (t.lista.length < 5) return send(res, 400, { error: 'Ese taller todavía no tiene sus preguntas listas.' });
      const r = { id: uid() + uid(), token: crypto.randomBytes(12).toString('hex'), nombre: nombrePropio(clip(b.nombre, 80)), correo: clip(b.correo, 100).toLowerCase(), tel: clip(b.tel, 30), centro: nombrePropio(clip(b.centro, 120)), provincia: clip(b.provincia, 40), distrito: clip(b.distrito, 20), taller: t.id, tallerNombre: t.nombre, creado: new Date().toISOString(), intentos: [], aprobado: false };
      if (r.nombre.split(' ').length < 2) return send(res, 400, { error: 'Escribe tu nombre y tu apellido, así saldrán en el certificado.' });
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(r.correo)) return send(res, 400, { error: 'Revisa tu correo: ahí te llega el certificado.' });
      if (!r.centro) return send(res, 400, { error: 'Escribe tu centro educativo.' });
      const cs = leerConsent(b.consent); if (cs.error) return send(res, 400, { error: cs.error.replace('enviar tu postulación', 'empezar') });
      r.consent = cs.consent;
      r.pend = { f: new Date().toISOString(), qs: azar(t.lista, 5) };
      await store.put('jornadas', r);
      return send(res, 200, { id: r.id, token: r.token, nombre: r.nombre, taller: t.nombre, preguntas: sinRespuesta(r.pend.qs) });
    }
    const r = await store.get('jornadas', clip(b.id, 40));
    if (!r || !b.token || r.token !== b.token) return send(res, 404, { error: 'No encontramos tu jornada. Empieza otra vez.' });
    const cert = { nombre: r.nombre, taller: r.tallerNombre, fecha: r.fAprobado, folio: r.folio, centro: r.centro };
    if (p === '/api/public/jornada/ver') return send(res, 200, { aprobado: r.aprobado, cert: r.aprobado ? cert : null, nombre: r.nombre, taller: r.tallerNombre, preguntas: !r.aprobado && r.pend ? sinRespuesta(r.pend.qs) : null });
    if (r.aprobado) return send(res, 200, { aprobado: true, cert });
    if (p === '/api/public/jornada/otra') {
      if (r.intentos.length >= 10) return send(res, 400, { error: 'Ya usaste los 10 intentos. Pídele ayuda a quien facilita el taller.' });
      const t = bk.talleres.find(x => x.id === r.taller); if (!t) return send(res, 400, { error: 'Ese taller ya no está disponible.' });
      const usadas = r.intentos.flatMap(x => x.ids || []);
      r.pend = { f: new Date().toISOString(), qs: azar(t.lista, 5, usadas) };
      await store.put('jornadas', r);
      return send(res, 200, { preguntas: sinRespuesta(r.pend.qs) });
    }
    if (p === '/api/public/jornada/responder') {
      if (!r.pend || !Array.isArray(b.respuestas)) return send(res, 400, { error: 'Abre las preguntas otra vez.' });
      const bien = r.pend.qs.map((x, i) => Number(b.respuestas[i]) === x.ok);
      const puntos = bien.filter(Boolean).length;
      r.intentos.push({ f: new Date().toISOString(), puntos, total: bien.length, ids: r.pend.qs.map(x => x.n) });
      delete r.pend;
      if (puntos === bien.length) {
        r.aprobado = true; r.fAprobado = iso(new Date());
        r.folio = 'J-' + r.fAprobado.replace(/-/g, '').slice(2) + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
        await store.put('jornadas', r);
        const enlace = `${baseUrl(req)}/?c=${r.id}.${r.token}#jornada`;
        const texto = String(TX.m_jornada || TEXTOS_DEF.m_jornada).replace(/\{nombre\}/g, first(r.nombre)).replace(/\{taller\}/g, r.tallerNombre).replace(/\{enlace\}/g, enlace);
        const correo = await mail.lePuedeLlegar(r.correo, !!(r.consent && r.consent.version)).catch(() => false);
        mail.jornada(r, texto, enlace).catch(e => console.error('correo', e));
        return send(res, 200, { aprobado: true, correo, puntos, total: bien.length, cert: { nombre: r.nombre, taller: r.tallerNombre, fecha: r.fAprobado, folio: r.folio, centro: r.centro } });
      }
      await store.put('jornadas', r);
      return send(res, 200, { aprobado: false, puntos, total: bien.length, malas: bien.map((x, i) => x ? null : i + 1).filter(Boolean), quedan: 10 - r.intentos.length });
    }
    return send(res, 404, { error: 'No existe.' });
  }

  // ----- equipo -----
  if (p.startsWith('/api/team')) {
    if (!isTeam(req)) return send(res, 401, { error: 'Código incorrecto.' });
    if (req.method === 'GET' && p === '/api/team/copia') {
      // Copia de todo lo guardado (postulaciones con sus documentos, estudiantes, jornadas, contactos, textos), para guardarla antes de cambiar de servidor.
      const out = { hecha: new Date().toISOString(), version: 1 };
      for (const k of [...KINDS, 'files']) out[k] = await store.list(k);
      const buf = Buffer.from(JSON.stringify(out));
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-length': buf.length, 'cache-control': 'no-store', 'content-disposition': `attachment; filename="copia-impulsa-${iso(new Date())}.json"` });
      return res.end(buf);
    }
    if (req.method === 'GET' && p === '/api/team/certificado') {
      const r = await store.get('jornadas', clip(url.searchParams.get('id'), 40));
      if (!r || !r.aprobado) return send(res, 404, { error: 'Esa persona todavía no tiene certificado.' });
      const pdf = certificado({ nombre: r.nombre, taller: r.tallerNombre, fecha: r.fAprobado, folio: r.folio, centro: r.centro, ciudad: TX.c_ciudad, organizacion: TX.c_org ? 'Fundación ' + String(TX.c_org).replace(/^Fundaci[oó]n /i, '') : '' });
      res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline; filename="certificado.pdf"' });
      return res.end(pdf);
    }
    if (req.method === 'GET' && p === '/api/team/state') {
      const out = { guardado: store.mode, ahora: new Date().toISOString() };
      for (const k of KINDS) out[k] = await store.list(k);
      out.apps = out.apps.map(({ token, pruebaPend, ...a }) => a);
      out.jornadas = out.jornadas.map(({ token, pend, consent, ...r }) => ({ ...r, menor: !!(consent && consent.mayor === false), intentos: (r.intentos || []).map(({ ids, ...x }) => x) }));
      const bk = await bancos(); out.bancos = { prueba: bk.pruebaTexto, talleres: bk.talleres.map(({ lista, ...t }) => ({ ...t, n: lista.length })), ejemplo: bk.ejemplo };
      out.mails = out.mails.slice(0, 200);
      out.mailCfg = await mail.cfg(); out.mailInfo = mail.info();
      // Compromiso del equipo: se pide por persona (por su nombre), no solo por aparato.
      const quien = normNombre(decodeURIComponent(String(req.headers['x-nombre'] || '')));
      out.equipo = { version: EQUIPO_V, texto: EQUIPO_TEXTO, acepto: !!quien && out.teamterms.some(t => t.version === EQUIPO_V && normNombre(t.nombre) === quien) };
      return send(res, 200, out);
    }
    if (req.method === 'GET' && p === '/api/team/file') {
      const f = await store.get('files', clip(url.searchParams.get('id'), 40));
      if (!f) return send(res, 404, { error: 'No encontramos ese archivo.' });
      const buf = Buffer.from(f.data, 'base64');
      res.writeHead(200, { 'content-type': f.type, 'content-length': buf.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; sandbox", 'content-disposition': `inline; filename="${encodeURIComponent(f.name)}"` });
      return res.end(buf);
    }
    if (req.method === 'POST' && p === '/api/team/reset') {
      // Reiniciar borra los datos de la demo, pero no quién aceptó el compromiso ni los Ajustes del equipo.
      const guardar = [...(await store.list('teamterms')).map(o => ['teamterms', o]), ...['textos', 'textoshist', 'bancos'].map(id => ['config', id])];
      const quedan = []; for (const [k, o] of guardar) { const v = typeof o === 'string' ? await store.get(k, o) : o; if (v) quedan.push([k, v]); }
      await store.clear(); for (const [k, v] of quedan) await store.put(k, v);
      await seed(); await mailSeed(); await consentSeed(); await cargarTextos();
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && p === '/api/team/acepto') {
      const b = await body(req).catch(() => null); const nombre = clip(b && b.nombre, 80);
      if (nombre.length < 3 || !b || b.acepta !== true) return send(res, 400, { error: 'Escribe tu nombre y marca el compromiso.' });
      const r = { id: uid() + uid(), nombre, version: EQUIPO_V, texto: EQUIPO_TEXTO, fecha: new Date().toISOString() };
      await store.put('teamterms', r);
      return send(res, 200, { ok: true, version: EQUIPO_V });
    }
    if (req.method === 'POST' && p === '/api/team/mail/check') {
      await mail.revisarTodo();
      return send(res, 200, { ok: true, mails: (await store.list('mails')).slice(0, 200) });
    }
    if (req.method === 'POST' && p === '/api/team/mail/test') {
      const c = await mail.cfg();
      if (!mail.okMail(c.prueba)) return send(res, 400, { error: 'Primero guarda un correo de prueba.' });
      const m = await mail.enviar({ tipo: 'prueba', para: c.prueba, nombre: '', asunto: 'Correo de prueba de la demo', texto: 'Si lees esto, los correos automáticos de la demo ya salen de verdad.\n\nEste mensaje solo llega al correo de prueba que guardaste en el panel.' });
      return send(res, 200, { ok: true, mail: m });
    }
    const m = p.match(/^\/api\/team\/(apps|st|letters|contacts|tasks|config)$/);
    if (req.method === 'PUT' && m) {
      let o = await body(req);
      if (!o || typeof o.id !== 'string' || o.id.length > 40) return send(res, 400, { error: 'Dato inválido.' });
      const old = await store.get(m[1], o.id);
      if (m[1] === 'apps' && old) { o.token = old.token; o.files = old.files; if (old.consent) o.consent = old.consent; else delete o.consent; }
      if (m[1] === 'apps' && !old) delete o.consent;
      if (m[1] === 'apps' && old) { const nueva = o.pruebaNueva === true; delete o.pruebaNueva; for (const k of ['prueba', 'pruebaPend']) { if (old[k] && !nueva) o[k] = old[k]; else delete o[k]; } }
      if (m[1] === 'apps' && Array.isArray(o.log)) {
        const n0 = old && Array.isArray(old.log) ? old.log.length : 0;
        for (let i = n0; i < o.log.length; i++) if (o.log[i] && typeof o.log[i].tx === 'string') o.log[i].tx = o.log[i].tx.replace(/\{enlace\}/g, `${baseUrl(req)}/?s=${o.id}.${o.token}#mi-estado`).slice(0, 1500);
      }
      if (m[1] === 'config' && o.id === 'bancos') {
        const errores = []; const prueba = clip(o.prueba, 20000); const r1 = parseBanco(prueba); r1.errores.forEach(e => errores.push('Prueba de admisión: ' + e));
        if (r1.preguntas.length < 5) errores.push('La prueba de admisión necesita al menos 5 preguntas.');
        const talleres = (Array.isArray(o.talleres) ? o.talleres : []).slice(0, 30).map(t => ({ id: clip(t.id, 40).replace(/[^a-z0-9-]/g, '') || uid(), nombre: clip(t.nombre, 80).replace(/\s+/g, ' ').replace(/^./, c => c.toUpperCase()), activo: t.activo !== false, preguntas: clip(t.preguntas, 20000) }));
        for (const t of talleres) { if (!t.nombre) errores.push('Un taller no tiene nombre.'); const r = parseBanco(t.preguntas); r.errores.forEach(e => errores.push(`${t.nombre}: ${e}`)); if (t.activo && r.preguntas.length < 5) errores.push(`${t.nombre}: necesita al menos 5 preguntas para poder abrirse.`); }
        if (errores.length) return send(res, 400, { error: errores.slice(0, 6).join(' ') });
        o = { id: 'bancos', prueba, talleres, f: new Date().toISOString(), quien: clip(o.quien, 60) };
      }
      if (m[1] === 'config' && o.id === 'mail') o = mail.limpiarCfg(o, old);
      if (m[1] === 'config' && o.id === 'textoshist') return send(res, 400, { error: 'El historial no se cambia a mano.' });
      if (m[1] === 'config' && o.id === 'textos') {
        o = { id: 'textos', vals: limpiarTextos(o.vals), f: new Date().toISOString(), quien: clip(o.quien, 60) };
        const h = (await store.get('config', 'textoshist')) || { id: 'textoshist', items: [] };
        h.items = [{ f: o.f, quien: o.quien, nota: clip(o.nota, 120), antes: (old && old.vals) || {} }, ...(h.items || [])].slice(0, 25);
        await store.put('config', h);
      }
      if (['contacts', 'st'].includes(m[1]) && typeof o.correo === 'string') o.correo = clip(o.correo, 120);
      await store.put(m[1], o);
      if (m[1] === 'apps' && Array.isArray(o.log)) { const n = (old && Array.isArray(old.log)) ? old.log.length : o.log.length; if (o.log.length > n) await mail.postulacion(o, o.log.slice(n)).catch(e => console.error('correo', e)); }
      if (m[1] === 'st') await mail.revisarEstudiante(o).catch(e => console.error('correo', e));
      if (m[1] === 'tasks' || m[1] === 'contacts') await mail.revisarTareas().catch(e => console.error('correo', e));
      if (m[1] === 'config' && o.id === 'mail') mail.revisarTodo().catch(e => console.error('correo', e));
      if (m[1] === 'config' && o.id === 'textos') await cargarTextos();
      return send(res, 200, { ok: true, mails: (await store.list('mails')).slice(0, 200) });
    }
  }
  send(res, 404, { error: 'No existe.' });
}

(async () => {
  store = await makeStore();
  const sv = await store.get('config', 'seed');
  if (await store.count() === 0) await seed();
  else if (!sv || sv.version !== SEED_VERSION) { await store.cleanup(); await seed(); }
  await store.purge(); // borra las pruebas internas y los archivos sin postulación
  await mailSeed();
  await consentSeed();
  if (!(await store.get('config', 'docs'))) await store.put('config', { id: 'docs', ejemplo: true, docs: DEFAULT_DOCS });
  await cargarTextos();
  { const ap = await store.list('apps'); console.log(`Postulaciones ahora: ${ap.length} (${ap.filter(a => !a.ejemplo).length} reales)`);
    // Resumen solo con números (sin nombres) de las postulaciones que no son de ejemplo.
    const re = ap.filter(a => !a.ejemplo);
    const nuestra = a => /prueba|test|demo/i.test(a.nombre || '') || /renaxit|nazaret|therojas|@ejemplo\.|agencia/i.test(a.correo || '') || /^jeremy\b.*rojas/i.test(a.nombre || '');
    const pruebas = re.filter(nuestra), personas = re.filter(a => !nuestra(a));
    const conDocs = l => l.filter(a => (a.files && Object.keys(a.files).length) || Object.values(a.docs && !Array.isArray(a.docs) ? a.docs : {}).some(v => v && v !== 'ejemplo.pdf')).length;
    const menores = l => l.filter(a => a.consent && a.consent.mayor === false).length;
    const sinTerm = l => l.filter(a => !(a.consent && a.consent.version)).length;
    const fechas = l => { const f = l.map(a => String(a.creado || a.fecha || '').slice(0, 10)).filter(Boolean).sort(); return f.length ? `${f[0]} a ${f[f.length - 1]}` : '-'; };
    const est = (await store.list('st')).filter(s => !s.ejemplo);
    console.log(`Resumen reales: ${re.length} postulaciones. Parecen pruebas nuestras: ${pruebas.length} (con documentos ${conDocs(pruebas)}). Parecen personas: ${personas.length}, con documentos ${conDocs(personas)}, menores con tutor ${menores(personas)}, sin términos aceptados ${sinTerm(personas)}, entraron ${fechas(personas)}. Por estado: ${JSON.stringify(personas.reduce((o, a) => (o[a.estado] = (o[a.estado] || 0) + 1, o), {}))}. Estudiantes no de ejemplo: ${est.length}. Archivos guardados: ${(await store.list('files')).length}.`); }
  mail = makeMail({ store, uid, iso });
  http.createServer((req, res) => handle(req, res).catch(e => { console.error(e); send(res, 500, { error: 'Error del servidor.' }); })).listen(PORT, () => console.log(`Demo lista en el puerto ${PORT} (guardado: ${store.mode}, correo: ${mail.info().conectado ? 'conectado' : 'simulado'})`));
  setTimeout(() => mail.revisarTodo().catch(e => console.error('correo', e)), 15e3);
  setInterval(() => mail.revisarTodo().catch(e => console.error('correo', e)), 30 * 60e3);
})();
