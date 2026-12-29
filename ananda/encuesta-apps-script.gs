/**
 * ANANDA · Encuesta de huéspedes + ranking de juegos + reseñas públicas
 * Guarda cada reseña en una planilla de Google, te la manda por mail
 * y devuelve el promedio de estrellas para la reputación de la web.
 * También guarda el ranking de los juegos (hoja "Ranking"): un puntaje por
 * nombre y juego, el mejor. Para borrar a alguien, borrá su fila en esa hoja.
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
  if (d.tipo === "ranking") return guardarPuntaje_(d);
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

// GET → { avg, count } para la reputación, ?ranking=1 → ranking de juegos,
//       ?resenas=1 → reseñas públicas (solo nombre de pila, cuándo vino, estrellas y lo que le encantó)
function doGet(e) {
  if (e && e.parameter && e.parameter.ranking) return json_({ ranking: topRanking_() });
  if (e && e.parameter && e.parameter.resenas) return json_(resenasPublicas_());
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

/* ---------- RESEÑAS PÚBLICAS (sitio ananda-publico) ---------- */
// Nunca se publican "No tanto", "Nos falta", "¿Volvería?" ni el apellido.
const ENCANTO = ["La estufa a leña","El jacuzzi","El bosque","El deck y la parrilla","La ducha exterior","La cercanía al mar","La decoración","La tranquilidad","La limpieza"];
const TEXT_SKIP = ["huev", "verg", "sexo"];   // demasiado comunes en texto normal ("huevos", "vergüenza")
function textoLimpio_(raw, max) {
  const s = String(raw || "").trim().replace(/\s+/g, " ").slice(0, max);
  if (!s) return "";
  const norm = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(.)\1+/g, "$1");
  const words = norm.split(/[^a-z0-9ñ]+/).filter(Boolean);
  const subs = BAD_SUB.filter(w => TEXT_SKIP.indexOf(w) < 0);
  if (words.some(w => BAD_WORD.indexOf(w) >= 0 || subs.some(b => w.indexOf(b) === 0))) return "";
  return s;
}
function nombrePublico_(raw) {
  const first = String(raw || "").trim().split(/\s+/)[0] || "";
  const ok = nombreValido_(first);
  return ok ? ok.charAt(0).toUpperCase() + ok.slice(1) : "Huésped";
}
function resenasPublicas_() {
  const sh = getSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return { avg: 0, count: 0, items: [] };
  const rows = sh.getRange(2, 1, n, 6).getValues();
  const items = [], stars = [];
  rows.forEach(r => {
    const e = Number(r[3]); if (!(e >= 1 && e <= 5)) return;
    stars.push(e);
    const tags = String(r[4] || "").split(",").map(t => t.trim()).filter(t => ENCANTO.indexOf(t) >= 0);
    items.push({ n: nombrePublico_(r[1]), f: textoLimpio_(r[2], 30), e: e, tags: tags, t: textoLimpio_(r[5], 400), d: r[0] instanceof Date ? r[0].getTime() : 0 });
  });
  items.sort((a, b) => b.d - a.d);
  const avg = stars.reduce((a, b) => a + b, 0) / stars.length;
  return { avg: Math.round(avg * 10) / 10, count: stars.length, items: items.slice(0, 60) };
}

/* ---------- RANKING DE JUEGOS ---------- */
const RANK_SHEET = "Ranking";
const RANK_MAX = { laberinto: 600, rompecabezas: 600, bloques: 200000 };   // tope de puntos por juego
const BAD_SUB = ["puta","puto","putit","mierd","pelotud","bolud","forro","forra","conchud","conchadetu","conchetum","chupal","chupam","chupapij","verga","poronga","chota","choto","garch","pajer","pajin","trolo","trola","maricon","marica","hijodep","hdp","sorete","culiad","culead","mogolic","retrasad","pendej","cornud","imbecil","estupid","idiot","tarad","nazi","hitler","fuck","shit","bitch","pussy","asshole","cunt","nigg","negrodemierd","porn","sexo","coger","cojer","cogid","cagon","cagar","cagad","ojete","tetona","pajero","malparid","gonorrea","cabron","zorra","perra","huev","weon","verg"];
const BAD_WORD = ["gil","gila","pene","pito","pija","pedo","caca","teta","tetas","orto","culo","ano","dick","cock","fag","bobo","boba","tonto","tonta","sexy","xxx","ql","ctm","lpm","lpqtp","nabo","nab"];

function nombreValido_(raw) {
  const s = String(raw || "").trim().replace(/\s+/g, " ");
  if (s.length < 2 || s.length > 16) return "";
  if (!/^[\p{L}\p{N} .'-]+$/u.test(s) || !/\p{L}/u.test(s)) return "";
  const leet = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" };
  const norm = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[0134578]/g, c => leet[c]).replace(/(.)\1+/g, "$1");
  const words = norm.split(/[ .'-]+/).filter(Boolean), compact = words.join("");
  if (BAD_SUB.some(w => compact.includes(w)) || BAD_WORD.some(w => words.indexOf(w) >= 0 || compact === w)) return "";
  return s;
}
const clave_ = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function guardarPuntaje_(d) {
  const juego = String(d.juego || ""), pts = Math.round(Number(d.puntos)), nombre = nombreValido_(d.nombre);
  if (!RANK_MAX[juego] || !(pts > 0 && pts <= RANK_MAX[juego]) || !nombre) return json_({ ok: false });
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = getRankSheet_(), n = sh.getLastRow() - 1, k = clave_(nombre);
    const rows = n > 0 ? sh.getRange(2, 1, n, 6).getValues() : [];
    const i = rows.findIndex(r => r[0] === juego && r[2] === k);
    if (i < 0) sh.appendRow([juego, nombre, k, pts, new Date(), 1]);
    else {
      const r = rows[i], fila = i + 2;
      sh.getRange(fila, 6).setValue(Number(r[5] || 0) + 1);
      if (pts > Number(r[3])) sh.getRange(fila, 2, 1, 4).setValues([[nombre, k, pts, new Date()]]);
    }
  } finally { lock.releaseLock(); }
  return json_({ ok: true });
}

function topRanking_() {
  const out = {}; Object.keys(RANK_MAX).forEach(j => out[j] = []);
  const sh = getRankSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return out;
  sh.getRange(2, 1, n, 4).getValues().forEach(r => { if (out[r[0]] && nombreValido_(r[1])) out[r[0]].push({ n: String(r[1]), p: Number(r[3]) }); });
  Object.keys(out).forEach(j => out[j] = out[j].sort((a, b) => b.p - a.p).slice(0, 10));
  return out;
}

function getRankSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(RANK_SHEET);
  if (!sh) {
    sh = ss.insertSheet(RANK_SHEET);
    sh.appendRow(["Juego", "Nombre", "Clave", "Puntos", "Fecha", "Partidas"]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, 6).setFontWeight("bold");
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
