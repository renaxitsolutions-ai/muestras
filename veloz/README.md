# VELOZ 3.0 — Publica en todas. Busca en todas.

Sistema para publicar un producto (hasta un carro) en varias plataformas a la
vez, crear contenido con IA y publicarlo en varias apps al mismo tiempo, buscar carros y piezas en todas al mismo tiempo comparando precio, calidad
y cercanía, y recibir alarmas de todo lo que pasa.

Proyecto grupal de Programación / Desarrollo de Aplicaciones.

## Cómo abrir la app

**Con Visual Studio Code:** instala la extensión *Live Server*, haz clic derecho
en `index.html` → *Open with Live Server*.

**Sin instalar nada:** desde una terminal dentro de la carpeta ejecuta
`python -m http.server 8000` y abre `http://localhost:8000`.

### Cuenta de demostración

Correo `demo@veloz.do` · Contraseña `veloz123`

Trae 2 publicaciones activas y una búsqueda guardada («corolla» hasta
RD$ 900,000) que dispara una alarma unos 30 segundos después de abrir la app.

## Funciones del MVP

**Vender en todas**
- Una sola publicación para producto, vehículo o pieza
- Se sube a la vez a Facebook Marketplace, Corotos, SuperCarros (solo vehículos), Instagram y WhatsApp Business
- Estado por plataforma: En cola → Publicando → Publicado o Error
- Reintentar o agregar foto si una plataforma falla (Instagram exige foto)
- Cambiar el precio en todas a la vez
- Marcar como vendido: se retira de todas a la vez

**Buscar en todas**
- Busca carros, piezas o todo en las 5 plataformas a la vez
- Filtros: precio máximo y distancia desde tu sector
- Compara con un puntaje: 45 % precio, 30 % calidad, 25 % cercanía
- Insignias: Mejor opción, Más barato, Mejor calidad, Más cerca
- Compara cada anuncio con el promedio de anuncios parecidos
- Búsquedas guardadas que avisan cuando aparece algo nuevo

**Crear con IA (nuevo en 3.0)**
- Escribes una idea (con producto, precio y foto si quieres), eliges objetivo y tono
- La IA escribe un texto distinto para Instagram, TikTok, Facebook, YouTube Shorts y Estados de WhatsApp
- Revisas, copias o pides otra versión, y publicas en todas a la vez
- Vistas por app y del mes; avisos al llegar a 1,000, 5,000, 10,000… vistas
- Cobro por resultados (propuesta): RD$ 25 por cada 1,000 vistas, las primeras 1,000 del mes gratis, tope RD$ 1,500
- En esta demo la IA es un generador de plantillas dentro del teléfono y las vistas se simulan

**Alarmas y notificaciones**
- Publicación lista o con error, nuevo interesado, coincidencia de búsqueda, cambio de precio, retiro por venta, contenido publicado y metas de vistas
- Cada tipo se puede activar o apagar
- Sonido de alarma y notificaciones del teléfono

**Cuenta:** registro, inicio de sesión, sector para distancias, eliminar cuenta.

## Estructura del proyecto

| Archivo | Qué hace |
| --- | --- |
| `index.html` | Página base: carga estilos y scripts |
| `css/estilos.css` | Todo el diseño. Colores y fuentes en variables de `:root` |
| `js/datos.js` | Guardar y leer datos, plataformas, sectores, distancias y datos de ejemplo |
| `js/auth.js` | Registro, inicio de sesión, eliminar cuenta |
| `js/alertas.js` | Sistema de alarmas: lista, ajustes, sonido y notificaciones |
| `js/publicaciones.js` | Publicar en varias plataformas, estados, precio y venta |
| `js/busqueda.js` | Buscar en todas, puntaje, comparación y búsquedas guardadas |
| `js/contenido.js` | Contenido con IA: textos por red, publicación, vistas y cobro por resultados |
| `js/app.js` | Pantallas, navegación, eventos y simulación cada 2 segundos |
| `manifest.json` | Nombre, colores e íconos para instalar la app |
| `sw.js` | Service worker: abre sin internet y muestra notificaciones |
| `privacidad.html` | Política de privacidad (la pide Google Play) |

Orden de carga: `datos.js` → `auth.js` → `alertas.js` → `publicaciones.js` →
`busqueda.js` → `app.js`.

## Qué es simulado en esta versión

Las conexiones con las plataformas, los mensajes de interesados y los anuncios
encontrados son datos de ejemplo. En la versión real:

| Plataforma | Cómo se conectaría |
| --- | --- |
| Instagram | API oficial de publicación para cuentas profesionales |
| Facebook Marketplace | Solo socios aprobados por Meta tienen API; mientras tanto, publicación asistida |
| Corotos, SuperCarros | No encontramos API pública; publicación asistida (VELOZ prepara el anuncio y lo abre listo) |
| WhatsApp Business | Publicación asistida en el catálogo o estado |

No se usan bots que se hagan pasar por el usuario, porque eso viola las reglas
de esas plataformas.

Además, los datos se guardan solo en el teléfono. El siguiente paso es cambiar
`leer()` y `guardar()` de `datos.js` por una base de datos en la nube.

## Publicar en Google Play

1. Subir esta carpeta a un hosting con HTTPS (Netlify o GitHub Pages).
2. Generar el paquete Android (.aab) en https://www.pwabuilder.com con la URL publicada.
3. Publicar `assetlinks.json` en `/.well-known/` del sitio.
4. Crear la ficha en Google Play Console y subir el .aab.

La guía completa está en el documento de la Fase 4.
