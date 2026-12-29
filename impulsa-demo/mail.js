// Correos automáticos de la demo.
// - Modo prueba (el de siempre): ningún correo sale a estudiantes, donantes ni contactos.
//   Si hay un correo de prueba en el panel y un servicio conectado, todo llega a esa dirección.
//   Si no, el correo queda como «simulado» en el registro.
// - Correos de la solicitud al postulante: salen solos si el servidor tiene MAIL_REAL=si,
//   salvo que el equipo los apague en el panel. Solo a quien aceptó los términos.
//   Notas, asistencia y recordatorios siempre van al correo de prueba.
//   Los registros de ejemplo nunca reciben correo.
// Servicio: Brevo por HTTPS (Render gratis bloquea los puertos SMTP 25, 465 y 587).
//   MAIL_API_KEY = clave de API de Brevo · MAIL_FROM = remitente verificado en Brevo · MAIL_FROM_NAME opcional.

const DEFAULTS = { id: 'mail', modo: 'prueba', prueba: '', nota: 70, asistencia: 80, dias: 3, avisos: { postulacion: true, jornada: true, nota: true, asistencia: true, recordatorio: true } };
const MOTIVO = { postulacion: 'Postulación', jornada: 'Jornada', nota: 'Nota baja', asistencia: 'Asistencia baja', recordatorio: 'Recordatorio', prueba: 'Prueba' };
const LIMITE_DIA = 250; // Brevo gratis permite 300 al día
const KEEP = 300;
const okMail = s => /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(String(s || ''));
const ejemploMail = s => /@ejemplo\.(com|org|do)$/i.test(String(s || ''));
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = function makeMail({ store, uid, iso }) {
  const env = () => ({ key: process.env.MAIL_API_KEY || '', from: process.env.MAIL_FROM || '', fromName: process.env.MAIL_FROM_NAME || 'Fundación Impulsa tu Liderazgo RD', real: process.env.MAIL_REAL === 'si', url: (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || '').replace(/\/$/, '') });
  const conectado = () => { const e = env(); return !!(e.key && okMail(e.from)); };

  async function cfg() {
    const c = (await store.get('config', 'mail')) || {};
    const out = { ...DEFAULTS, ...c, avisos: { ...DEFAULTS.avisos, ...(c.avisos || {}) } };
    out.nota = Math.min(100, Math.max(0, Number(out.nota) || DEFAULTS.nota));
    out.asistencia = Math.min(100, Math.max(0, Number(out.asistencia) || DEFAULTS.asistencia));
    out.dias = Math.min(30, Math.max(0, Math.round(Number(out.dias)) || 0));
    out.postulantes = env().real && c.postulantes !== false;
    out.modo = out.postulantes ? 'real' : 'prueba';
    return out;
  }
  // Lo que el panel puede guardar; los correos al postulante solo salen si el servidor tiene MAIL_REAL=si.
  function limpiarCfg(o, viejo) {
    const n = { ...DEFAULTS, ...(viejo || {}) };
    if (typeof o.prueba === 'string') n.prueba = okMail(o.prueba.trim()) ? o.prueba.trim().slice(0, 120) : '';
    for (const k of ['nota', 'asistencia', 'dias']) if (o[k] !== undefined && o[k] !== '' && !isNaN(Number(o[k]))) n[k] = Number(o[k]);
    if (o.avisos && typeof o.avisos === 'object') n.avisos = Object.fromEntries(Object.keys(DEFAULTS.avisos).map(k => [k, o.avisos[k] !== false]));
    if (typeof o.postulantes === 'boolean') n.postulantes = o.postulantes;
    delete n.modo;
    n.id = 'mail';
    return n;
  }
  function info() { const e = env(); return { conectado: conectado(), remitente: conectado() ? e.from : '', realPermitido: e.real, limiteDia: LIMITE_DIA }; }

  // Cuántos salieron hoy: se cuenta una vez y luego se lleva la cuenta en memoria (con muchas personas a la vez, leer todo el registro en cada correo tumba el servidor).
  let hoyCuenta = null;
  async function enviadosHoy() { const hoy = iso(new Date()); if (!hoyCuenta || hoyCuenta.dia !== hoy) hoyCuenta = { dia: hoy, n: (await store.list('mails')).filter(m => /^enviado/.test(m.estado) && m.dia === hoy).length }; return hoyCuenta.n; }
  // El registro se recorta como mucho una vez por minuto, no en cada correo.
  let podando = null, ultimaPoda = 0;
  async function podar() { if (podando || Date.now() - ultimaPoda < 60e3) return; ultimaPoda = Date.now(); podando = (async () => { const all = await store.list('mails'); for (const m of all.slice(KEEP)) await store.del('mails', m.id); })().finally(() => { podando = null; }); return podando; }

  function html(nombre, texto, enlace) {
    const parr = String(texto).split(/\n{2,}/).map(p => `<p style="margin:0 0 14px">${escH(p).replace(/\n/g, '<br>')}</p>`).join('');
    return `<div style="background:#eef4fb;padding:28px 12px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 26px;color:#161b33;font-size:15px;line-height:1.55">`
      + `<p style="margin:0 0 18px;font-weight:bold;color:#1a6ed6">Fundación Impulsa tu Liderazgo RD</p>${parr}`
      + (enlace ? `<p style="margin:18px 0 0"><a href="${escH(enlace)}" style="background:#1a6ed6;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;display:inline-block">Ver en la plataforma</a></p>` : '')
      + `</div><p style="max-width:560px;margin:12px auto 0;color:#6b7690;font-size:12px;text-align:center">Correo automático de la Fundación Impulsa tu Liderazgo RD sobre el diplomado «Yo Emprendedor». Si no quieres recibir más correos como este, pídeselo a la fundación.</p></div>`;
  }

  async function brevo({ to, nombre, asunto, texto, enlace }) {
    const e = env();
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': e.key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: e.fromName, email: e.from }, to: [{ email: to, name: nombre || undefined }], subject: asunto, textContent: texto + (enlace ? `\n\n${enlace}` : '') + '\n\nSi no quieres recibir más correos como este, pídeselo a la fundación.', htmlContent: html(nombre, texto, enlace) }),
      signal: AbortSignal.timeout(15000)
    });
    if (!r.ok) { const t = await r.text().catch(() => ''); let m = t; try { m = JSON.parse(t).message || t; } catch (x) {} throw new Error(`Brevo respondió ${r.status}${m ? ': ' + String(m).slice(0, 160) : ''}`); }
  }

  // Manda (o simula) un correo y lo deja en el registro. tipo: postulacion | nota | asistencia | recordatorio | prueba
  async function enviar({ tipo, para, nombre, asunto, texto, ref, ejemplo, clave, enlace, noCorreo, autorizado }) {
    if (clave) clave += '|' + String(para || '').toLowerCase();
    if (clave && await store.get('mailsent', clave)) return null;
    const c = await cfg();
    if (tipo !== 'prueba' && c.avisos[tipo] === false) return null;
    const m = { id: uid() + uid(), creado: new Date().toISOString(), dia: iso(new Date()), tipo, motivo: MOTIVO[tipo] || tipo, para: String(para || ''), nombre: nombre || '', asunto, texto, ref: ref || '', modo: c.modo, enviadoA: '', estado: 'simulado', nota: '' };
    let destino = '';
    if (tipo === 'prueba') destino = c.prueba;
    else if (noCorreo) { m.estado = 'no desea correos'; m.nota = 'Pidió no recibir correos; quedó solo en el registro.'; }
    else if (!okMail(para)) { m.estado = 'sin correo'; m.nota = 'Esta persona no tiene un correo guardado.'; }
    else if ((tipo === 'postulacion' || tipo === 'jornada') && c.postulantes) {
      if (ejemplo || ejemploMail(para)) m.nota = 'Registro de ejemplo: nunca se le envía.';
      else if (!autorizado) { m.estado = 'sin autorización'; m.nota = 'No ha aceptado los Términos y condiciones; quedó solo en el registro.'; }
      else destino = para;
    }
    else destino = c.prueba;
    if (destino && !conectado()) { m.nota = 'Falta conectar el servicio de correo; por eso quedó simulado.'; destino = ''; }
    if (!destino && m.estado === 'simulado' && !m.nota) m.nota = 'Sin correo de prueba guardado: no salió a nadie.';
    if (destino) {
      if (await enviadosHoy() >= LIMITE_DIA) { m.estado = 'pausado'; m.nota = `Se llegó al límite de ${LIMITE_DIA} correos de hoy.`; }
      else {
        const asuntoFinal = destino === para ? asunto : `[Prueba] ${asunto}`;
        const textoFinal = destino === para ? texto : `(Correo de prueba. A la persona le iría a: ${para || 'nadie'})\n\n${texto}`;
        try { await brevo({ to: destino, nombre, asunto: asuntoFinal, texto: textoFinal, enlace }); m.estado = destino === para ? 'enviado' : 'enviado a prueba'; m.enviadoA = destino; if (hoyCuenta) hoyCuenta.n++; }
        catch (e) { m.estado = 'error'; m.nota = String(e.message || e).slice(0, 220); }
      }
    }
    await store.put('mails', m);
    if (clave && !['error', 'pausado', 'no desea correos', 'sin autorización'].includes(m.estado)) await store.put('mailsent', { id: clave, f: m.creado });
    await podar();
    return m;
  }

  const first = n => String(n || '').split(' ')[0];
  const enlaceSolicitud = a => { const u = env().url; return u ? u + (a && a.token ? `/?s=${a.id}.${a.token}` : '/') + '#mi-estado' : ''; };
  const ASUNTO = { recibida: 'Recibimos tu postulación', revision: 'Tu postulación está en revisión', prueba: 'Tienes una prueba para tu postulación', entrevista: 'Pasaste a la entrevista', espera: 'Tu postulación quedó en lista de espera', admitida: '¡Fuiste admitido(a) a «Yo Emprendedor»!', noadmitida: 'Sobre tu postulación a «Yo Emprendedor»' };
  const ASUNTO_K = { faltan: 'Te falta un documento para tu postulación', docsok: 'Tu postulación ya está completa', quito: 'Quitaste un documento de tu postulación', pruebaok: 'Recibimos tu prueba' };

  // Cada mensaje nuevo que le llega al postulante en «Mi solicitud» también le llega por correo.
  async function postulacion(a, nuevos) {
    for (const [i, msg] of nuevos.entries()) {
      const tx = String(msg.tx || '');
      const asunto = ASUNTO_K[msg.k] || ASUNTO[msg.k] || (/nos falta/i.test(tx) ? 'Te falta un documento para tu postulación' : /Recibimos tus documentos/i.test(tx) ? 'Tu postulación ya está completa' : /^Quitaste/.test(tx) ? 'Quitaste un documento de tu postulación' : (ASUNTO[a.estado] || 'Novedades de tu postulación'));
      await enviar({ tipo: 'postulacion', para: a.correo, nombre: a.nombre, asunto, texto: tx, ref: 'app:' + a.id, ejemplo: a.ejemplo, noCorreo: a.noCorreo, autorizado: !!(a.consent && a.consent.version), enlace: enlaceSolicitud(a), clave: `app:${a.id}:${(a.log || []).length - nuevos.length + i}` });
    }
  }

  async function correoDe(s) {
    if (okMail(s.correo)) return s.correo;
    if (s.appId) { const a = await store.get('apps', s.appId); if (a && okMail(a.correo)) return a.correo; }
    return '';
  }
  async function revisarEstudiante(s, c) {
    c = c || await cfg();
    const para = await correoDe(s);
    if (Number(s.asistencia) > 0 && Number(s.asistencia) < c.asistencia)
      await enviar({ tipo: 'asistencia', para, nombre: s.nombre, ref: 'st:' + s.id, ejemplo: s.ejemplo, noCorreo: s.noCorreo, clave: `asis:${s.id}:${s.asistencia}`,
        asunto: 'Tu asistencia en el diplomado está baja',
        texto: `Hola ${first(s.nombre)}, tu asistencia en el diplomado «Yo Emprendedor» va en ${s.asistencia}%, y lo mínimo es ${c.asistencia}%.\n\nSi te está costando conectarte a las clases, escríbenos y buscamos la forma de ayudarte. Queremos verte terminar.` });
    for (const n of s.notas || []) if (n.nota && Number(n.nota) < c.nota)
      await enviar({ tipo: 'nota', para, nombre: s.nombre, ref: 'st:' + s.id, ejemplo: s.ejemplo, noCorreo: s.noCorreo, clave: `nota:${s.id}:${n.curso}:${n.nota}`,
        asunto: `Tu nota en ${n.curso} está por debajo de lo mínimo`,
        texto: `Hola ${first(s.nombre)}, tu nota en ${n.curso} es ${n.nota}, y la mínima del diplomado es ${c.nota}.\n\nTodavía estás a tiempo de subirla. Si necesitas apoyo, responde este correo y te ponemos en contacto con tu facilitador.` });
  }

  const fechaLarga = f => { const [y, mo, d] = String(f).split('-').map(Number); return y ? `${d} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][mo - 1]} de ${y}` : f; };
  async function revisarTareas(c) {
    c = c || await cfg();
    const hoy = iso(new Date());
    const tasks = (await store.list('tasks')).filter(t => t.recordar && !t.done && t.vence);
    for (const t of tasks) {
      const ct = await store.get('contacts', t.cid); if (!ct) continue;
      const dias = Math.round((Date.parse(t.vence) - Date.parse(hoy)) / 864e5);
      const qué = String(t.recordatorio || t.tx || '').trim();
      const base = { tipo: 'recordatorio', para: ct.correo, nombre: ct.nombre, ref: 'task:' + t.id, ejemplo: ct.ejemplo || t.ejemplo, noCorreo: ct.noCorreo };
      if (dias <= 0) await enviar({ ...base, clave: `rec:${t.id}:${t.vence}:dia`, asunto: dias === 0 ? 'Recordatorio para hoy' : 'Recordatorio pendiente',
        texto: `Hola, ${ct.nombre}. Le escribimos de la Fundación Impulsa tu Liderazgo RD para recordarle ${qué}, ${dias === 0 ? 'previsto para hoy' : 'que estaba previsto para el ' + fechaLarga(t.vence)}.\n\nSi ya lo hizo, gracias, y puede ignorar este mensaje.` });
      else if (dias <= c.dias) await enviar({ ...base, clave: `rec:${t.id}:${t.vence}:antes`, asunto: `Recordatorio: ${fechaLarga(t.vence)}`,
        texto: `Hola, ${ct.nombre}. Le escribimos de la Fundación Impulsa tu Liderazgo RD para recordarle ${qué}, previsto para el ${fechaLarga(t.vence)}.\n\nGracias por su apoyo al diplomado «Yo Emprendedor».` });
    }
  }

  let corriendo = null;
  async function revisarTodo() {
    if (corriendo) return corriendo;
    corriendo = (async () => { const c = await cfg(); for (const s of await store.list('st')) await revisarEstudiante(s, c); await revisarTareas(c); })().finally(() => { corriendo = null; });
    return corriendo;
  }

  // Certificado de una jornada aprobada: le llega a la persona si aceptó los términos.
  // ¿Le saldría este correo a la persona misma? (y no solo al registro o al correo de prueba)
  async function lePuedeLlegar(para, autorizado) { const c = await cfg(); return !!(c.postulantes && c.avisos.jornada !== false && autorizado && okMail(para) && !ejemploMail(para) && conectado()); }
  async function jornada(r, texto, enlace) {
    await enviar({ tipo: 'jornada', para: r.correo, nombre: r.nombre, asunto: `Tu certificado: ${r.tallerNombre}`, texto, ref: 'jor:' + r.id, ejemplo: r.ejemplo, autorizado: !!(r.consent && r.consent.version), enlace, clave: `jor:${r.id}:cert` });
  }
  return { cfg, limpiarCfg, info, enviar, postulacion, jornada, lePuedeLlegar, revisarEstudiante, revisarTareas, revisarTodo, okMail };
};
