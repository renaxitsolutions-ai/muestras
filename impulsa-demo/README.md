# Demo · Impulsa tu Liderazgo RD

Demo de TheRojas AI Agency: formulario de postulación, panel del equipo (postulaciones, fichas de estudiantes, cartas de recomendación, reportes y CRM).

- `server.js`: servidor Node sin frameworks. Guarda en PostgreSQL si existe `DATABASE_URL`; si no, en memoria.
- `TEAM_CODE`: código de acceso al panel del equipo (variable de entorno, nunca en el repositorio).
- Moodle y los avisos por correo o WhatsApp están simulados.

## Correos automáticos
- `mail.js`: avisos de la postulación, nota baja, asistencia baja y recordatorios a contactos (tareas con «recordar»). Registro en la pestaña «Correos» del panel.
- Modo prueba por defecto: nada sale a estudiantes ni contactos. Con un correo de prueba guardado en el panel, todo va a esa dirección.
- Envío por la API HTTPS de Brevo, porque Render gratis bloquea SMTP (25, 465, 587). Variables: `MAIL_API_KEY` (clave de Brevo), `MAIL_FROM` (remitente verificado en Brevo), `MAIL_FROM_NAME` (opcional).
- Modo real solo si el servidor tiene `MAIL_REAL=si` y el equipo lo enciende en el panel. Los registros de ejemplo (`@ejemplo.com`) nunca reciben correo.

## Aviso de datos y autorización
- El formulario muestra el aviso (quién recibe los datos, para qué, quién los ve, que se guardan en Estados Unidos y cómo pedir corregirlos o borrarlos) antes de pedir datos, y exige aceptarlo. Si quien postula es menor de 18 años, pide nombre, parentesco y contacto del padre, madre o tutor y que confirme su autorización.
- La ficha guarda la versión, la fecha y el texto aceptado (`consent`). El panel señala las postulaciones sin autorización; esas personas ven el aviso en «Mi solicitud» y no pueden subir documentos hasta aceptarlo.
- `DATOS_CONTACTO` (opcional): correo o teléfono para pedir ver, corregir o borrar datos. Sin él, el aviso dice que se pida por los canales oficiales de la fundación.
- El texto es un borrador basado en la Ley 172-13 (arts. 5 y 80) y la Ley 136-03; debe revisarlo la fundación.
