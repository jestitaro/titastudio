# Ananda · sitio público

Versión para compartir de la web de Ananda: fotos, comodidades, reseñas, historia y reservas con Gianini.
No tiene WiFi, teléfonos, heladera, juegos ni encuesta (eso queda en la guía privada `ananda/`).

- **Reseñas:** salen solas de la planilla "Ananda · Reseñas" (mismo Apps Script de la encuesta, `?resenas=1`).
  Se muestra solo el nombre de pila, cuándo vino, las estrellas y lo que le encantó.
  Para sacar una reseña, borrá su fila en la planilla.
- **Gianini:** cargá el teléfono en `CONFIG.gianini.phone` (formato 5492255XXXXXX) y aparecen los botones de WhatsApp y Llamar.
- **Publicar:** arrastrá esta carpeta a app.netlify.com como un sitio nuevo.

## Seguridad
`_headers` (Netlify lo lee solo) agrega: política de contenido (CSP), anti-iframe, HSTS, nosniff,
Referrer-Policy y Permissions-Policy. Si sumás un servicio externo nuevo, hay que habilitar su dominio en la CSP.

## Analytics
Cloudflare Web Analytics (gratis, sin cookies): creá la cuenta, agregá el sitio y pegá el token
en el comentario del final de `index.html` (sacando el `<!--` y `-->`).
