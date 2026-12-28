# Demo · Impulsa tu Liderazgo RD

Demo de TheRojas AI Agency: formulario de postulación, panel del equipo (postulaciones, fichas de estudiantes, cartas de recomendación, reportes y CRM).

- `server.js`: servidor Node sin frameworks. Guarda en PostgreSQL si existe `DATABASE_URL`; si no, en memoria.
- `TEAM_CODE`: código de acceso al panel del equipo (variable de entorno, nunca en el repositorio).
- Moodle y los avisos por correo o WhatsApp están simulados.

## Correos automáticos
- `mail.js`: avisos de la postulación, nota baja, asistencia baja y recordatorios a contactos (tareas con «recordar»). Registro en la pestaña «Correos» del panel.
- Modo prueba por defecto: nada sale a estudiantes ni contactos. Con un correo de prueba guardado en el panel, todo va a esa dirección.
- Envío por la API HTTPS de Brevo, porque Render gratis bloquea SMTP (25, 465, 587). Variables: `MAIL_API_KEY` (clave de Brevo), `MAIL_FROM` (remitente verificado en Brevo), `MAIL_FROM_NAME` (opcional).
- Con `MAIL_REAL=si`, los correos de la solicitud le llegan solos a cada postulante que aceptó los términos (el equipo los puede apagar en el panel). Notas, asistencia y recordatorios siempre van al correo de prueba. Los registros de ejemplo (`@ejemplo.com`) nunca reciben correo.

## Términos y condiciones y autorización
- Página de Términos y condiciones con la política de datos en `/#terminos` (también `/terminos`). El formulario muestra un aviso corto con enlace y una casilla obligatoria para aceptarlos. Si quien postula es menor de 18 años, pide nombre, parentesco y contacto del padre, madre o tutor y que confirme su autorización.
- La ficha guarda la versión, la fecha y el texto aceptado (`consent`). El panel señala las postulaciones sin autorización; esas personas ven el aviso en «Mi solicitud» y no pueden subir documentos hasta aceptarlo.
- `DATOS_CONTACTO` (opcional): correo o teléfono para pedir ver, corregir o borrar datos. Sin él, el aviso dice que se pida por los canales oficiales de la fundación.
- El equipo acepta un compromiso de reserva de los datos la primera vez que entra al panel en cada equipo (se guarda nombre, versión y fecha).
- La ficha de cada postulante, estudiante y contacto tiene «No enviarle correos».
- El texto es un borrador basado en la Ley 172-13 (arts. 5, 79 y 80) y la Ley 136-03; debe aprobarlo la fundación y conviene que lo revise un abogado. Si cambia, sube la versión (`TERMINOS_V`).

## Ajustes del sistema (pestaña «Ajustes» del panel)

El equipo cambia solo, sin programar: textos de la página de inicio, abrir o cerrar las postulaciones y su mensaje, el nombre de la cohorte, los mensajes al postulante (con `{nombre}` y `{faltan}`), los datos de las cartas, el contacto para pedir datos (sale en los Términos y reemplaza a `DATOS_CONTACTO`) y el aviso de abajo.
Se guarda en `config/textos`; cada cambio deja en `config/textoshist` quién, cuándo y cómo estaba antes (últimos 25), para deshacer. El servidor solo acepta campos conocidos y los muestra como texto.
