/* ANANDA · sitio público (sin datos internos de la casa)
   Las reseñas salen de la planilla "Ananda · Reseñas" vía el mismo Apps Script de la encuesta. */
const CONFIG = {
  endpoint: "https://script.google.com/macros/s/AKfycbzpRb9M3zeG9Xo-MZKHeQcJCuVpr923LQe-Umr-MhUT092Sn7BVBrmvxcc64YnSwMBD/exec",
  minToShowAvg: 3,           // reseñas mínimas para mostrar el promedio
  // Gianini Inmobiliaria. Formato internacional sin espacios, celular con 9: 5492255XXXXXX
  gianini: { phone: "" },
};

const PHOTOS = [
  { src: "img/deck-hamaca.jpg",    alt: "Deck con pórtico naranja, mesa y hamaca paraguaya", w: 864, h: 1536 },
  { src: "img/exterior-deck.jpg",  alt: "Fondo con deck, pérgola y ducha exterior", w: 1800, h: 1013 },
  { src: "img/deck-luces.jpg",     alt: "Deck de noche con luces en los pinos, la cocina iluminada y el perro en la puerta", w: 1672, h: 941 },
  { src: "img/living.jpg",         alt: "Living con estufa a leña y TV", w: 1800, h: 1013 },
  { src: "img/escalera.jpg",       alt: "Escalera con ventanales al bosque", w: 1012, h: 1800 },
  { src: "img/cocina.jpg",         alt: "Cocina y comedor", w: 1800, h: 1013 },
  { src: "img/detalle.jpg",        alt: "Aromatizador Ananda, lavanda y cuenco de cerámica hecho a mano", w: 1024, h: 1536 },
  { src: "img/frente.jpg",         alt: "Frente de la casa entre los pinos", w: 1800, h: 1013 },
];

const INVENTORY = [
  { name: "Cocina y comedor", items: ["Heladera con freezer","Cocina a gas con horno","Horno eléctrico","Pava eléctrica","Tostadora","Cafetera italiana","Extractor","Mesa de comedor con sillas","Vajilla y utensilios de cocina","Tacho de residuos"] },
  { name: "Living", items: ["Sillón esquinero","Televisor","WiFi","Ventilador"] },
  { name: "Calefacción", items: ["Estufa a leña con leñero","Caloventores en todas las habitaciones","Estufa a garrafa móvil"] },
  { name: "Habitaciones", items: ["Jacuzzi en la habitación de planta alta","Televisores en las habitaciones de planta alta","Vestidor en la habitación con cama de 2 plazas","Cajoneras","Percheros con estantes","Cortinas blackout","Ventiladores","Acolchados y almohadas",{ note: "No incluye sábanas ni toallas." }] },
  { name: "Baños y lavado", items: ["2 baños (1 en suite)","Toalleros en ambos baños","Tachos de residuos en ambos baños","Secador de pelo","Agua caliente","Secarropas"] },
  { name: "Limpieza", items: ["Escoba","Secador","Pala","Balde"] },
  { name: "Exterior", items: ["Parrilla","Deck con pérgola","Mesa y sillas de exterior","Ducha exterior","Bacha exterior"] },
];


const $ = s => document.querySelector(s);
const phFallback = img => { img.addEventListener("error", () => { img.removeAttribute("src"); img.dataset.missing = img.getAttribute("data-file") || "foto pendiente"; img.classList.add("ph"); }, { once: true }); };
document.querySelectorAll("img.ph").forEach(i => { i.setAttribute("data-file", i.getAttribute("src")); phFallback(i); i.addEventListener("load", () => i.classList.remove("ph")); });

const FILL_ICONS = [
  // pinos
  `<svg viewBox="0 0 78 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 6 10 24h6L6 38h7L3 52h38L31 38h7L28 24h6z"/><path d="M22 52v7"/><path d="M60 20l-8 12h4l-7 10h5l-7 10h26l-7-10h5l-7-10h4z"/><path d="M60 52v7"/></svg>`,
  // piña
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 4v6"/><path d="M32 10c-10 0-16 9-16 21s7 23 16 27c9-4 16-15 16-27s-6-21-16-21z"/><path d="M19 22c4 3 9 4 13 4s9-1 13-4M17 33c5 4 10 5 15 5s10-1 15-5M20 45c4 3 8 4 12 4s8-1 12-4"/><path d="M26 12c-2 6-3 13 0 19 2 6 1 14-2 21M38 12c2 6 3 13 0 19-2 6-1 14 2 21M32 26v32"/></svg>`,
];

// Galería tipo Pinterest: cada foto va a la columna más baja
const gal = $("#gallery");
const tiles = PHOTOS.map((p, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", "Ampliar: " + p.alt);
  b.innerHTML = `<img src="${p.src}" alt="${p.alt}" loading="lazy" width="${p.w}" height="${p.h}">`;
  b.onclick = () => openLb(i);
  return b;
});
const galMQ = matchMedia("(min-width: 760px)");
function layoutGallery(){
  const n = galMQ.matches ? 3 : 2;
  gal.innerHTML = "";
  const cols = Array.from({ length: n }, () => { const c = document.createElement("div"); c.className = "gal-col"; gal.appendChild(c); return c; });
  const hgt = new Array(n).fill(0);
  PHOTOS.forEach((p, i) => { const k = hgt.indexOf(Math.min(...hgt)); cols[k].appendChild(tiles[i]); hgt[k] += p.h / p.w; });
  // Rellenar las columnas más cortas con un bloque ilustrado
  const max = Math.max(...hgt);
  let f = 0;
  cols.forEach((c, k) => {
    if (max - hgt[k] < 0.12) return;
    const d = document.createElement("div");
    d.className = "gal-fill" + (f % 2 ? " alt" : "");
    d.setAttribute("aria-hidden", "true");
    d.innerHTML = FILL_ICONS[f % FILL_ICONS.length];
    // alternar: uno al final de la columna, el siguiente después de la primera foto
    if (f % 2 && c.children.length > 1) c.insertBefore(d, c.children[1]); else c.appendChild(d);
    f++;
  });
}
layoutGallery();
galMQ.addEventListener("change", layoutGallery);
const lb = $("#lb"), lbImg = $("#lb-img"), lbCap = $("#lb-cap");
let cur = 0, touchX = null;
function openLb(i){ cur = i; showLb(); lb.showModal(); }
function showLb(){ const p = PHOTOS[cur]; lbImg.src = p.src; lbImg.alt = p.alt; lbCap.textContent = `${p.alt} · ${cur+1}/${PHOTOS.length}`; }
const step = d => { cur = (cur + d + PHOTOS.length) % PHOTOS.length; showLb(); };
$("#lb-close").onclick = () => lb.close();
$("#lb-prev").onclick = () => step(-1);
$("#lb-next").onclick = () => step(1);
lb.addEventListener("keydown", e => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });
lb.addEventListener("touchstart", e => touchX = e.touches[0].clientX, { passive: true });
lb.addEventListener("touchend", e => { if (touchX === null) return; const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); touchX = null; });
lb.addEventListener("click", e => { if (e.target.classList.contains("lb-inner")) lb.close(); });

// Inventario
const invTabs = $("#inv-tabs"), invPanel = $("#inv-panel");
invTabs.innerHTML = INVENTORY.map((c, i) => `<button type="button" role="tab" id="inv-t${i}" aria-controls="inv-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${c.name}<small>${c.items.filter(it => typeof it === "string").length}</small></button>`).join("");
function invShow(i, focus){
  const c = INVENTORY[i], items = c.items.filter(it => typeof it === "string"), note = c.items.find(it => it.note);
  invTabs.querySelectorAll("button").forEach((b, j) => { b.setAttribute("aria-selected", j === i); b.tabIndex = j === i ? 0 : -1; });
  const b = invTabs.children[i]; invPanel.setAttribute("aria-labelledby", b.id);
  invPanel.innerHTML = `<ul>${items.map(it => `<li>${it}</li>`).join("")}</ul>${note ? `<p class="inv-note">${note.note}</p>` : ""}`;
  if (focus) b.focus();
  const tl = invTabs.getBoundingClientRect(), bl = b.getBoundingClientRect();
  if (bl.left < tl.left || bl.right > tl.right - 28) invTabs.scrollBy({ left: bl.left - tl.left - 20, behavior: "smooth" });
}
const invMore = () => invTabs.classList.toggle("more", invTabs.scrollLeft + invTabs.clientWidth < invTabs.scrollWidth - 4);
invTabs.addEventListener("scroll", invMore, { passive: true }); addEventListener("resize", invMore);
invTabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) invShow([...invTabs.children].indexOf(b)); });
invTabs.addEventListener("keydown", e => {
  const n = INVENTORY.length, cur = [...invTabs.children].findIndex(b => b.getAttribute("aria-selected") === "true");
  const k = { ArrowRight: (cur + 1) % n, ArrowLeft: (cur - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
  if (k !== undefined){ e.preventDefault(); invShow(k, true); }
});
invShow(0); invMore();


// Contacto de Gianini (solo si está cargado el teléfono)
if (CONFIG.gianini.phone) $("#host-actions").insertAdjacentHTML("afterbegin", `
  <a class="btn btn-terra" href="https://wa.me/${CONFIG.gianini.phone}?text=${encodeURIComponent("Hola, quería consultar por la casa Ananda en Mar Azul.")}" target="_blank" rel="noopener">Consultar por WhatsApp</a>
  <a class="map-btn" href="tel:+${CONFIG.gianini.phone}">Llamar</a>`);

// Reseñas desde la planilla
const STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`;
const stars = (n, label) => `<span class="rv-stars" role="img" aria-label="${label || n + " de 5 estrellas"}">${[1,2,3,4,5].map(i => STAR.replace("<svg", `<svg class="${i <= Math.round(n) ? "on" : ""}"`)).join("")}</span>`;
const esc = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let RV = [], shown = 0;
function rvCard(r){
  return `<article class="rv">
    ${stars(r.e)}
    ${r.t ? `<q>${esc(r.t)}</q>` : ""}
    ${r.tags && r.tags.length ? `<div class="rv-tags" aria-label="Le encantó">${r.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    <p class="rv-who"><strong>${esc(r.n)}</strong>${r.f ? ` · ${esc(r.f)}` : ""}</p>
  </article>`;
}
function rvMore(){
  const next = RV.slice(shown, shown + 6); shown += next.length;
  $("#rv-list").insertAdjacentHTML("beforeend", next.map(rvCard).join(""));
  $("#rv-more").hidden = shown >= RV.length;
}
$("#rv-more").onclick = rvMore;
(async function loadReviews(){
  try {
    const r = await (await fetch(CONFIG.endpoint + "?resenas=1")).json();
    RV = r.items || [];
    if (r.count >= CONFIG.minToShowAvg){
      $("#rv-avg").textContent = r.avg.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      $("#rv-avg-stars").innerHTML = stars(r.avg);
      $("#rv-count").textContent = `${r.count} reseñas`;
      $("#rv-score").hidden = false;
    }
  } catch { RV = []; }
  $("#rv-empty").hidden = RV.length > 0;
  rvMore();
})();

// Nav activa
const links = [...document.querySelectorAll(".nav a")];
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(l => { const on = l.getAttribute("href") === "#" + e.target.id; l.classList.toggle("on", on); if (on && innerWidth < 900) l.scrollIntoView({ inline: "nearest", block: "nearest" }); });
}), { rootMargin: "-45% 0px -50% 0px" });
["fotos","inventario","resenas","historia","reservas"].forEach(id => io.observe(document.getElementById(id)));
const navUl = document.querySelector(".nav ul");
const navEnd = () => navUl.classList.toggle("at-end", navUl.scrollLeft + navUl.clientWidth >= navUl.scrollWidth - 4);
navUl.addEventListener("scroll", navEnd, { passive: true }); addEventListener("resize", navEnd); navEnd();
