/* =========================================================
   datos.js — Guardar y leer información + datos de prueba
   ---------------------------------------------------------
   RavLoz guarda todo en el almacenamiento del navegador
   (localStorage), que funciona como una pequeña base de datos
   dentro del teléfono. Cada dato se guarda como texto JSON.

   En una versión real, estas funciones se cambiarían por una
   base de datos en la nube (por ejemplo Firebase) sin tocar
   el resto de la app.
   ========================================================= */

const PREFIJO = 'ravloz_';     // todas las claves empiezan así
const VERSION_DATOS = 3;      // si cambia, se recargan los datos de prueba
const memoria = {};           // respaldo si el navegador bloquea localStorage

/** Lee un dato guardado. Si no existe, devuelve el valor por defecto. */
function leer(clave, porDefecto) {
  try {
    const texto = localStorage.getItem(PREFIJO + clave);
    return texto === null ? porDefecto : JSON.parse(texto);
  } catch (error) {
    return clave in memoria ? memoria[clave] : porDefecto;
  }
}

/** Guarda un dato. Devuelve false si no hubo espacio para guardarlo. */
function guardar(clave, valor) {
  memoria[clave] = valor;
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
    return true;
  } catch (error) {
    return false;
  }
}

/** Crea un identificador único, por ejemplo "p-lq3x9a2b". */
function nuevoId(inicio) {
  return inicio + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** Da formato de pesos dominicanos: 2450 → "RD$ 2,450". */
function dinero(cantidad) {
  return 'RD$ ' + Math.round(Number(cantidad)).toLocaleString('en-US');
}

/* ---------------------------------------------------------
   Plataformas donde RavLoz publica y busca
   - tipos: qué se puede publicar ahí
   - conexion: cómo se conectaría en la versión real
   - requiereFoto: Instagram no acepta publicaciones sin foto
   --------------------------------------------------------- */
const PLATAFORMAS = [
  { id: 'marketplace', nombre: 'Facebook Marketplace', corto: 'Marketplace', sigla: 'FM', tipos: ['producto', 'vehiculo', 'pieza'], conexion: 'Asistida' },
  { id: 'corotos', nombre: 'Corotos', corto: 'Corotos', sigla: 'CO', tipos: ['producto', 'vehiculo', 'pieza'], conexion: 'Asistida' },
  { id: 'supercarros', nombre: 'SuperCarros', corto: 'SuperCarros', sigla: 'SC', tipos: ['vehiculo'], conexion: 'Asistida' },
  { id: 'instagram', nombre: 'Instagram', corto: 'Instagram', sigla: 'IG', tipos: ['producto', 'vehiculo', 'pieza'], conexion: 'API oficial', requiereFoto: true },
  { id: 'whatsapp', nombre: 'WhatsApp Business', corto: 'WhatsApp', sigla: 'WA', tipos: ['producto', 'vehiculo', 'pieza'], conexion: 'Asistida' }
];

function buscarPlataforma(id) {
  return PLATAFORMAS.find(p => p.id === id);
}

const TIPOS = { producto: 'Producto', vehiculo: 'Vehículo', pieza: 'Pieza' };
const CONDICIONES = ['Nuevo', 'Como nuevo', 'Usado'];

/* ---------------------------------------------------------
   Sectores de Santo Domingo con coordenadas aproximadas.
   Sirven para calcular qué tan cerca está cada anuncio.
   --------------------------------------------------------- */
const SECTORES = {
  'Zona Colonial': [18.4733, -69.8836],
  'Gazcue': [18.4680, -69.9010],
  'Naco': [18.4780, -69.9300],
  'Piantini': [18.4730, -69.9380],
  'Bella Vista': [18.4560, -69.9400],
  'Arroyo Hondo': [18.5050, -69.9500],
  'Herrera': [18.4800, -70.0000],
  'Los Alcarrizos': [18.5130, -70.0130],
  'Villa Mella': [18.5550, -69.9100],
  'Los Mina': [18.4950, -69.8500],
  'Ensanche Ozama': [18.4880, -69.8650],
  'San Isidro': [18.4950, -69.7700]
};

/**
 * Distancia en km entre dos sectores (fórmula de Haversine:
 * mide la distancia sobre la superficie curva de la Tierra).
 */
function distanciaKm(sectorA, sectorB) {
  const [lat1, lon1] = SECTORES[sectorA] || SECTORES['Naco'];
  const [lat2, lon2] = SECTORES[sectorB] || SECTORES['Naco'];
  const rad = g => g * Math.PI / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Texto de distancia: "3.4 km" o "menos de 1 km". */
function textoDistancia(km) {
  return km < 1 ? 'menos de 1 km' : km.toFixed(1) + ' km';
}

/* ---------------------------------------------------------
   Anuncios de ejemplo que aparecen al buscar.
   calificacion = nota del vendedor (1 a 5).
   --------------------------------------------------------- */
const LISTADOS_DEMO = [
  { id: 'l-01', tipo: 'vehiculo', titulo: 'Toyota Corolla 2015 LE', precio: 785000, plataforma: 'corotos', sector: 'Los Mina', condicion: 'Usado', calificacion: 4.2, anio: 2015, km: 98000, emoji: '🚗', palabras: 'toyota corolla carro sedan' },
  { id: 'l-02', tipo: 'vehiculo', titulo: 'Toyota Corolla 2016', precio: 865000, plataforma: 'supercarros', sector: 'Piantini', condicion: 'Como nuevo', calificacion: 4.8, anio: 2016, km: 74000, emoji: '🚗', palabras: 'toyota corolla carro sedan' },
  { id: 'l-03', tipo: 'vehiculo', titulo: 'Toyota Corolla 2014', precio: 690000, plataforma: 'marketplace', sector: 'Villa Mella', condicion: 'Usado', calificacion: 3.6, anio: 2014, km: 132000, emoji: '🚗', palabras: 'toyota corolla carro sedan' },
  { id: 'l-04', tipo: 'vehiculo', titulo: 'Honda Civic 2017 EX', precio: 1150000, plataforma: 'supercarros', sector: 'Naco', condicion: 'Como nuevo', calificacion: 4.7, anio: 2017, km: 61000, emoji: '🚗', palabras: 'honda civic carro sedan' },
  { id: 'l-05', tipo: 'vehiculo', titulo: 'Honda Civic 2016', precio: 945000, plataforma: 'marketplace', sector: 'Herrera', condicion: 'Usado', calificacion: 3.9, anio: 2016, km: 89000, emoji: '🚗', palabras: 'honda civic carro sedan' },
  { id: 'l-06', tipo: 'vehiculo', titulo: 'Hyundai Sonata 2015', precio: 620000, plataforma: 'corotos', sector: 'Ensanche Ozama', condicion: 'Usado', calificacion: 4.0, anio: 2015, km: 110000, emoji: '🚗', palabras: 'hyundai sonata carro sedan' },
  { id: 'l-07', tipo: 'vehiculo', titulo: 'Hyundai Sonata 2016', precio: 715000, plataforma: 'supercarros', sector: 'Arroyo Hondo', condicion: 'Como nuevo', calificacion: 4.5, anio: 2016, km: 95000, emoji: '🚗', palabras: 'hyundai sonata carro sedan' },
  { id: 'l-08', tipo: 'vehiculo', titulo: 'Kia K5 2015', precio: 640000, plataforma: 'marketplace', sector: 'Los Alcarrizos', condicion: 'Usado', calificacion: 3.5, anio: 2015, km: 120000, emoji: '🚗', palabras: 'kia k5 optima carro sedan' },
  { id: 'l-09', tipo: 'vehiculo', titulo: 'Honda CR-V 2016', precio: 1280000, plataforma: 'supercarros', sector: 'Bella Vista', condicion: 'Como nuevo', calificacion: 4.6, anio: 2016, km: 70000, emoji: '🚙', palabras: 'honda crv cr-v jeepeta suv' },
  { id: 'l-10', tipo: 'vehiculo', titulo: 'Toyota RAV4 2014', precio: 1050000, plataforma: 'corotos', sector: 'Gazcue', condicion: 'Usado', calificacion: 4.1, anio: 2014, km: 101000, emoji: '🚙', palabras: 'toyota rav4 jeepeta suv' },
  { id: 'l-11', tipo: 'vehiculo', titulo: 'Suzuki Swift 2019', precio: 690000, plataforma: 'instagram', sector: 'Zona Colonial', condicion: 'Como nuevo', calificacion: 4.3, anio: 2019, km: 38000, emoji: '🚗', palabras: 'suzuki swift carro hatchback' },
  { id: 'l-12', tipo: 'vehiculo', titulo: 'Nissan Frontier 2015', precio: 1100000, plataforma: 'corotos', sector: 'San Isidro', condicion: 'Usado', calificacion: 3.8, anio: 2015, km: 140000, emoji: '🛻', palabras: 'nissan frontier camioneta pickup' },
  { id: 'l-13', tipo: 'pieza', titulo: 'Alternador Toyota Corolla 2009-2013', precio: 6500, plataforma: 'corotos', sector: 'Herrera', condicion: 'Usado', calificacion: 4.0, emoji: '⚙️', palabras: 'alternador toyota corolla repuesto' },
  { id: 'l-14', tipo: 'pieza', titulo: 'Alternador Toyota Corolla 2009-2013 (nuevo)', precio: 11800, plataforma: 'marketplace', sector: 'Naco', condicion: 'Nuevo', calificacion: 4.6, emoji: '⚙️', palabras: 'alternador toyota corolla repuesto' },
  { id: 'l-15', tipo: 'pieza', titulo: 'Pastillas de freno Honda Civic 2016-2020', precio: 2350, plataforma: 'instagram', sector: 'Piantini', condicion: 'Nuevo', calificacion: 4.7, emoji: '🛑', palabras: 'pastillas freno frenos honda civic repuesto' },
  { id: 'l-16', tipo: 'pieza', titulo: 'Pastillas de freno Honda Civic', precio: 1600, plataforma: 'marketplace', sector: 'Los Mina', condicion: 'Nuevo', calificacion: 3.7, emoji: '🛑', palabras: 'pastillas freno frenos honda civic repuesto' },
  { id: 'l-17', tipo: 'pieza', titulo: 'Batería 12 V 60 Ah', precio: 7900, plataforma: 'whatsapp', sector: 'Gazcue', condicion: 'Nuevo', calificacion: 4.5, emoji: '🔋', palabras: 'bateria batería carro repuesto' },
  { id: 'l-18', tipo: 'pieza', titulo: 'Batería 12 V 60 Ah', precio: 6200, plataforma: 'corotos', sector: 'Villa Mella', condicion: 'Nuevo', calificacion: 3.9, emoji: '🔋', palabras: 'bateria batería carro repuesto' },
  { id: 'l-19', tipo: 'pieza', titulo: 'Bomba de agua Hyundai Sonata 2011-2014', precio: 3400, plataforma: 'corotos', sector: 'Ensanche Ozama', condicion: 'Usado', calificacion: 3.8, emoji: '⚙️', palabras: 'bomba agua hyundai sonata repuesto' },
  { id: 'l-20', tipo: 'pieza', titulo: 'Bomba de agua Hyundai Sonata', precio: 4900, plataforma: 'whatsapp', sector: 'Bella Vista', condicion: 'Nuevo', calificacion: 4.6, emoji: '⚙️', palabras: 'bomba agua hyundai sonata repuesto' },
  { id: 'l-21', tipo: 'pieza', titulo: 'Retrovisor derecho Toyota Corolla 2014-2016', precio: 2800, plataforma: 'marketplace', sector: 'Herrera', condicion: 'Usado', calificacion: 3.5, emoji: '🪞', palabras: 'retrovisor espejo toyota corolla repuesto' },
  { id: 'l-22', tipo: 'pieza', titulo: 'Gomas 195/65R15 (juego de 4)', precio: 18500, plataforma: 'instagram', sector: 'Arroyo Hondo', condicion: 'Nuevo', calificacion: 4.8, emoji: '🛞', palabras: 'gomas llantas neumaticos 195/65r15 r15 repuesto' },
  { id: 'l-23', tipo: 'pieza', titulo: 'Gomas 195/65R15 (juego de 4)', precio: 14000, plataforma: 'corotos', sector: 'Los Alcarrizos', condicion: 'Usado', calificacion: 3.6, emoji: '🛞', palabras: 'gomas llantas neumaticos 195/65r15 r15 repuesto' },
  { id: 'l-24', tipo: 'pieza', titulo: 'Radiador Honda Civic 2016-2021', precio: 8700, plataforma: 'whatsapp', sector: 'Naco', condicion: 'Nuevo', calificacion: 4.4, emoji: '⚙️', palabras: 'radiador honda civic repuesto' },
  { id: 'l-25', tipo: 'pieza', titulo: 'Faro delantero Toyota RAV4 2013-2015', precio: 5200, plataforma: 'marketplace', sector: 'San Isidro', condicion: 'Usado', calificacion: 3.9, emoji: '💡', palabras: 'faro luz toyota rav4 repuesto' }
];

/* Cuenta de prueba (contraseña "ravloz123") */
const USUARIO_DEMO = { id: 'u-demo', nombre: 'Usuario de prueba', correo: 'demo@ravloz.do', sector: 'Naco' };
const CLAVE_DEMO = 'ravloz123';

/** Publicaciones de la cuenta de prueba, ya publicadas hace un rato. */
function publicacionesDemo(ahora) {
  const hace = horas => ahora - horas * 3600000;
  const publicado = (id, horas, interesados) => ({ id, estado: 'publicado', proximo: null, publicadoEn: hace(horas), interesados, error: '' });
  return [
    {
      id: 'v-demo-1', usuarioId: 'u-demo', tipo: 'vehiculo', titulo: 'Honda Accord 2013', precio: 640000,
      condicion: 'Usado', sector: 'Naco', emoji: '🚗', foto: null,
      descripcion: 'Un solo dueño, mantenimientos al día, gomas nuevas.',
      vehiculo: { marca: 'Honda', modelo: 'Accord', anio: 2013, km: 118000, transmision: 'Automática', combustible: 'Gasolina' },
      estado: 'activa', creado: hace(30), resumenPublicado: true, resumenRetiro: false,
      proximoInteresado: ahora + 40000, interesadosTotal: 5,
      plataformas: [publicado('marketplace', 30, 2), publicado('corotos', 30, 1), publicado('supercarros', 30, 2), publicado('whatsapp', 30, 0)]
    },
    {
      id: 'v-demo-2', usuarioId: 'u-demo', tipo: 'producto', titulo: 'Laptop 15 pulgadas, 16 GB RAM', precio: 28500,
      condicion: 'Como nuevo', sector: 'Naco', emoji: '💻', foto: null,
      descripcion: 'Con cargador original. Ideal para estudiantes.',
      estado: 'activa', creado: hace(6), resumenPublicado: true, resumenRetiro: false,
      proximoInteresado: ahora + 70000, interesadosTotal: 1,
      plataformas: [publicado('marketplace', 6, 1), publicado('corotos', 6, 0), publicado('whatsapp', 6, 0)]
    }
  ];
}

/** Carga los datos de prueba la primera vez que se abre la app. */
function iniciarDatos() {
  if (leer('version', 0) === VERSION_DATOS) return;
  const ahora = Date.now();
  guardar('usuarios', [{ ...USUARIO_DEMO, claveHash: hashClave(USUARIO_DEMO.correo, CLAVE_DEMO), creado: ahora }]);
  guardar('publicaciones', publicacionesDemo(ahora));
  guardar('listados', LISTADOS_DEMO);
  guardar('contenidos', contenidosDemo(ahora));
  guardar('busquedas', [{
    id: 'b-demo', usuarioId: 'u-demo', texto: 'corolla', tipo: 'vehiculo', precioMax: 900000, distanciaMax: 0,
    creado: ahora, proximaRevision: ahora + 30000, coincidencias: 0
  }]);
  guardar('alertas', [
    { id: 'a-demo-0', usuarioId: 'u-demo', tipo: 'contenido', texto: '«Gomas 205/55 R16» llegó a 10,000 vistas entre 5 apps.', fecha: ahora - 1800000, leida: true, enlace: { pantalla: 'contenido', datos: 'c-demo-1' } },
    { id: 'a-demo-1', usuarioId: 'u-demo', tipo: 'interes', texto: 'Nuevo interesado en SuperCarros: «¿Acepta traspaso?» — Honda Accord 2013', fecha: ahora - 3600000, leida: true, enlace: { pantalla: 'publicacion', datos: 'v-demo-1' } },
    { id: 'a-demo-2', usuarioId: 'u-demo', tipo: 'publicacion', texto: '«Laptop 15 pulgadas, 16 GB RAM» se publicó en 3 de 3 plataformas.', fecha: ahora - 6 * 3600000, leida: true, enlace: { pantalla: 'publicacion', datos: 'v-demo-2' } }
  ]);
  guardar('version', VERSION_DATOS);
}

/** Borra todo lo guardado y vuelve a cargar los datos de prueba. */
function reiniciarDatos() {
  try {
    Object.keys(localStorage)
      .filter(clave => clave.startsWith(PREFIJO))
      .forEach(clave => localStorage.removeItem(clave));
  } catch (error) { /* sin localStorage: basta con limpiar la memoria */ }
  Object.keys(memoria).forEach(clave => delete memoria[clave]);
  iniciarDatos();
}
