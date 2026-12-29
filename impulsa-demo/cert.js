'use strict';
// Certificado de jornada en PDF, hecho a mano (sin librerías). Plantilla de ejemplo:
// el diseño final, la firma y el texto los da la fundación.
const fs = require('fs');
const path = require('path');
const W = {"Helvetica":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],"Helvetica-Bold":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],"Times-Italic":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,420,500,500,833,778,214,333,333,500,675,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,675,675,675,500,920,611,611,667,722,611,611,722,722,333,444,667,556,833,667,722,611,722,611,500,556,722,611,833,611,556,556,389,278,389,422,500,333,500,500,444,500,444,278,500,500,278,278,444,278,722,500,500,500,500,389,389,278,500,444,667,444,444,389,400,275,400,541,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,250,389,500,500,500,500,275,500,333,760,276,500,675,333,760,333,400,675,300,300,333,500,523,250,333,300,310,500,750,750,750,500,611,611,611,611,611,611,889,667,611,611,611,611,333,333,333,333,722,667,722,722,722,722,722,675,722,722,722,722,722,556,611,500,500,500,500,500,500,500,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,675,500,500,500,500,500,444,500,444],"Times-BoldItalic":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,389,555,500,500,833,778,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,832,667,667,667,722,667,667,722,778,389,500,667,611,889,722,722,611,722,667,556,611,722,667,889,667,611,611,333,278,333,570,500,333,500,500,444,500,444,333,500,556,278,278,500,278,778,556,500,500,500,389,389,278,556,444,667,500,444,389,348,220,348,570,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,250,389,500,500,500,500,220,500,333,747,266,500,606,333,747,333,400,570,300,300,333,576,500,250,333,300,300,500,750,750,750,500,667,667,667,667,667,667,944,667,667,667,667,667,389,389,389,389,722,722,722,722,722,722,722,570,722,722,722,722,722,611,611,500,500,500,500,500,500,500,722,444,444,444,444,444,278,278,278,278,500,556,500,500,500,500,500,570,500,556,556,556,556,444,500,444],"Times-Roman":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,250,333,500,500,500,500,200,500,333,760,276,500,564,333,760,333,400,564,300,300,333,500,453,250,333,300,310,500,750,750,750,444,722,722,722,722,722,722,889,667,611,611,611,611,333,333,333,333,722,722,722,722,722,722,722,564,722,722,722,722,722,722,556,500,444,444,444,444,444,444,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,564,500,500,500,500,500,500,500,500]};
let LOGO = null; try { LOGO = fs.readFileSync(path.join(__dirname, 'cert-logo.jpg')); } catch (e) {}
const jpgSize = b => { let i = 2; while (i < b.length) { if (b[i] !== 0xFF) return null; const m = b[i + 1], L = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xC3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }; i += 2 + L; } return null; };
const lat = s => Buffer.from(String(s).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\xFF]/g, ''), 'latin1');
const esc = s => lat(s).toString('latin1').replace(/[\\()]/g, m => '\\' + m);
const ancho = (s, f, pt) => [...lat(s)].reduce((t, c) => t + (W[f][c] || 500), 0) * pt / 1000;
const F = { 'Helvetica': 'F1', 'Helvetica-Bold': 'F2', 'Times-Italic': 'F3', 'Times-BoldItalic': 'F4', 'Times-Roman': 'F5' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaLarga = iso => { const [y, m, d] = String(iso || '').split('-').map(Number); return y ? `${d} de ${MESES[m - 1]} de ${y}` : ''; };

function certificado({ nombre, taller, fecha, folio, centro, ciudad, organizacion }) {
  const PW = 842, PH = 595; const c = [];
  const col = (r, g, b) => `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  const NAVY = col(0, 0, 112), RED = col(221, 10, 0), INK = col(40, 42, 66), MUT = col(110, 112, 135), PAPER = col(251, 248, 241), GOLD = col(178, 146, 82);
  const txt = (s, f, pt, color, x, y, centrado) => { let size = pt; if (centrado) { while (ancho(s, f, size) > PW - 170 && size > 9) size -= 1; x = (PW - ancho(s, f, size)) / 2; } c.push(`BT /${F[f]} ${size} Tf ${color} rg ${x.toFixed(1)} ${y} Td (${esc(s)}) Tj ET`); };
  // papel y marcos
  c.push(`${PAPER} rg 0 0 ${PW} ${PH} re f`);
  c.push(`${NAVY} RG 2.2 w 26 26 ${PW - 52} ${PH - 52} re S`);
  c.push(`${GOLD} RG 0.7 w 34 34 ${PW - 68} ${PH - 68} re S`);
  // franja roja a la izquierda, como un listón
  c.push(`${RED} rg 26 26 7 ${PH - 52} re f`);
  // esquinas con un detalle fino
  for (const [x, y, sx, sy] of [[34, 34, 1, 1], [PW - 34, 34, -1, 1], [34, PH - 34, 1, -1], [PW - 34, PH - 34, -1, -1]]) c.push(`${GOLD} RG 0.7 w ${x + sx * 10} ${y + sy * 10} m ${x + sx * 46} ${y + sy * 10} l S ${x + sx * 10} ${y + sy * 10} m ${x + sx * 10} ${y + sy * 46} l S`);
  let imgs = '';
  const dim = LOGO && jpgSize(LOGO);
  if (dim) { const h = 74, w = h * dim.w / dim.h; c.push(`q ${w.toFixed(1)} 0 0 ${h} ${((PW - w) / 2).toFixed(1)} ${PH - 62 - h} cm /Im1 Do Q`); imgs = '/XObject << /Im1 6 0 R >>'; }
  txt('CERTIFICADO DE APROBACIÓN', 'Helvetica-Bold', 13, NAVY, 0, PH - 168, true);
  c.push(`${GOLD} RG 0.8 w ${PW / 2 - 60} ${PH - 178} m ${PW / 2 + 60} ${PH - 178} l S`);
  txt('La Fundación Impulsa tu Liderazgo RD certifica que', 'Times-Italic', 15, MUT, 0, PH - 212, true);
  txt(nombre, 'Times-BoldItalic', 40, NAVY, 0, PH - 268, true);
  { const w = Math.min(PW - 170, Math.max(320, ancho(nombre, 'Times-BoldItalic', 40) + 40)); c.push(`${NAVY} RG 0.6 w ${((PW - w) / 2).toFixed(1)} ${PH - 282} m ${((PW + w) / 2).toFixed(1)} ${PH - 282} l S`); }
  txt(centro ? `del ${centro},` : '', 'Times-Roman', 13, INK, 0, PH - 306, true);
  txt('aprobó la prueba final del taller', 'Times-Roman', 15, INK, 0, PH - 332, true);
  txt(`«${taller}»`, 'Helvetica-Bold', 19, RED, 0, PH - 362, true);
  txt(`en las Jornadas de la fundación, en ${ciudad || 'Santo Domingo'}, el ${fechaLarga(fecha)}.`, 'Times-Roman', 14, INK, 0, PH - 390, true);
  // firma y sello (de ejemplo)
  c.push(`${INK} RG 0.6 w 130 112 m 330 112 l S ${PW - 330} 112 m ${PW - 130} 112 l S`);
  txt('Firma de quien dirige', 'Helvetica', 9.5, MUT, 130 + (200 - ancho('Firma de quien dirige', 'Helvetica', 9.5)) / 2, 98);
  txt(organizacion || 'Fundación Impulsa tu Liderazgo RD', 'Helvetica', 9.5, MUT, PW - 330 + (200 - ancho(organizacion || 'Fundación Impulsa tu Liderazgo RD', 'Helvetica', 9.5)) / 2, 98);
  txt(`Folio ${folio}`, 'Helvetica-Bold', 9, NAVY, 0, 104, true);
  txt('Plantilla de ejemplo: el diseño final, la firma y el texto los pone la fundación.', 'Helvetica', 8, MUT, 0, 52, true);
  const stream = Buffer.from(c.join('\n'), 'latin1');
  const fonts = Object.entries(F).map(([n, id], i) => `/${id} ${7 + i} 0 R`).join(' ');
  const objs = [];
  objs[1] = Buffer.from('<< /Type /Catalog /Pages 2 0 R >>');
  objs[2] = Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objs[3] = Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Contents 4 0 R /Resources << /Font << ${fonts} >> ${imgs} >> >>`);
  objs[4] = Buffer.concat([Buffer.from(`<< /Length ${stream.length} >>\nstream\n`), stream, Buffer.from('\nendstream')]);
  objs[5] = Buffer.from(`<< /Title (${esc('Certificado - ' + nombre)}) /Creator (Impulsa tu Liderazgo RD) >>`);
  objs[6] = dim ? Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${dim.w} /Height ${dim.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${LOGO.length} >>\nstream\n`), LOGO, Buffer.from('\nendstream')]) : Buffer.from('null');
  Object.keys(F).forEach((n, i) => { objs[7 + i] = Buffer.from(`<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`); });
  const parts = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')]; const off = []; let pos = parts[0].length;
  for (let i = 1; i < objs.length; i++) { off[i] = pos; const b = Buffer.concat([Buffer.from(`${i} 0 obj\n`), objs[i], Buffer.from('\nendobj\n')]); parts.push(b); pos += b.length; }
  const xref = [`xref\n0 ${objs.length}\n0000000000 65535 f \n`, ...off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n')].join('');
  parts.push(Buffer.from(xref + `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${pos}\n%%EOF\n`));
  return Buffer.concat(parts);
}
module.exports = { certificado, fechaLarga };
