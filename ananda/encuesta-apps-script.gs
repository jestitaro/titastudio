/**
 * ANANDA · Encuesta de huéspedes
 * Guarda cada reseña en una planilla de Google, te la manda por mail
 * y devuelve el promedio de estrellas para la reputación de la web.
 *
 * Cómo instalarlo (5 minutos):
 * 1. Creá una planilla nueva en Google Sheets (ej: "Ananda · Reseñas").
 * 2. Extensiones → Apps Script. Borrá lo que haya y pegá este archivo entero. Guardá.
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web.
 *      Ejecutar como: Yo
 *      Quién tiene acceso: Cualquier usuario
 * 4. Autorizá los permisos (planilla y mail) y copiá la URL que termina en /exec.
 * 5. Pegala en index.html → CONFIG.survey.endpoint.
 * 6. Opcional: elegí la función "probarMail" arriba y tocá Ejecutar para recibir
 *    un mail de prueba y confirmar que todo funciona.
 *
 * Los mails llegan a la cuenta de Google con la que creaste la planilla.
 * Para mandarlos a otra dirección (o a varias, separadas por coma), completá MAIL_AVISO.
 *
 * Si después cambiás este código, hacé Implementar → Administrar implementaciones →
 * editar → Nueva versión, así la URL sigue siendo la misma.
 */

const SHEET_NAME = "Reseñas";
const MAIL_AVISO = "";   // vacío = tu propia cuenta de Google
const HEADERS = [
  "Fecha", "Nombre", "Cuándo vino", "Estrellas",
  "Le encantó", "Le encantó (texto)",
  "No tanto", "No tanto (texto)",
  "Nos falta", "Nos falta (texto)",
  "¿Volvería?", "¿Recomendaría?"
];

function doPost(e) {
  const d = JSON.parse(e.postData.contents || "{}");
  const stars = Number(d.estrellas);
  if (!(stars >= 1 && stars <= 5)) return json_({ ok: false, error: "estrellas inválidas" });

  const list = v => (Array.isArray(v) ? v.join(", ") : "");
  const txt = v => String(v || "").slice(0, 1000);

  getSheet_().appendRow([
    new Date(), txt(d.nombre), txt(d.fecha), stars,
    list(d.encanto), txt(d.encanto_txt),
    list(d.no_tanto), txt(d.no_tanto_txt),
    list(d.falta), txt(d.falta_txt),
    txt(d.volveria), txt(d.recomendaria)
  ]);
  try { avisarPorMail_(d, stars); } catch (err) { console.error(err); }
  return json_({ ok: true });
}

// GET → { avg, count } para mostrar la reputación en la web
function doGet() {
  const sh = getSheet_();
  const rows = sh.getLastRow() - 1;
  if (rows < 1) return json_({ avg: 0, count: 0 });
  const vals = sh.getRange(2, 4, rows, 1).getValues().flat().map(Number).filter(n => n >= 1 && n <= 5);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  return json_({ avg: Math.round(avg * 10) / 10, count: vals.length });
}

function avisarPorMail_(d, stars) {
  const to = MAIL_AVISO || Session.getEffectiveUser().getEmail();
  if (!to) return;
  const esc = v => String(v || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const list = v => (Array.isArray(v) && v.length ? v.join(", ") : "");
  const line = (a, b) => [list(a), String(b || "").trim()].filter(Boolean).join(" · ") || "—";
  const nombre = String(d.nombre || "").trim() || "Un huésped";
  const estrellas = "★".repeat(stars) + "☆".repeat(5 - stars);
  const filas = [
    ["Estrellas", estrellas + " (" + stars + "/5)"],
    ["Le encantó", line(d.encanto, d.encanto_txt)],
    ["No tanto", line(d.no_tanto, d.no_tanto_txt)],
    ["Nos falta", line(d.falta, d.falta_txt)],
    ["¿Volvería?", d.volveria || "—"],
    ["¿Recomendaría?", d.recomendaria || "—"],
    ["Cuándo vino", d.fecha || "—"],
  ];
  const html = '<div style="font-family:Arial,sans-serif;max-width:560px;color:#2B1C14">' +
    '<h2 style="margin:0 0 4px;color:#A9491B">Nueva reseña de Ananda</h2>' +
    '<p style="margin:0 0 16px;color:#6A5446">' + esc(nombre) + " dejó su opinión.</p>" +
    '<table style="border-collapse:collapse;width:100%">' +
    filas.map(([k, v]) => '<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #eee;color:#6A5446;white-space:nowrap;vertical-align:top">' + k +
      '</td><td style="padding:8px 0;border-bottom:1px solid #eee">' + esc(v) + "</td></tr>").join("") +
    "</table>" +
    '<p style="margin-top:18px"><a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '" style="color:#A9491B">Ver todas las reseñas</a></p></div>';
  const texto = filas.map(([k, v]) => k + ": " + v).join("\n");
  MailApp.sendEmail({ to: to, subject: "Nueva reseña de Ananda: " + stars + "/5 · " + nombre, body: texto, htmlBody: html, name: "Ananda · Mar Azul" });
}

// Ejecutala una vez desde el editor para autorizar el mail y recibir una prueba
function probarMail() {
  avisarPorMail_({ nombre: "Prueba", fecha: "hoy", encanto: ["La estufa a leña", "El bosque"], no_tanto: ["¡Nada, todo diez!"],
    falta: [], falta_txt: "Juegos de mesa", volveria: "Sí", recomendaria: "Sí" }, 5);
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
