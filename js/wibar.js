"use strict";
/* ======================================================================
   wibar
   ====================================================================== */
const currentTag = () => CONFIG.tags[S.tag];
const currentLayout = () => currentTag().layouts[S.layout[S.tag] || 0];

function renderWibar() {
  const tl = $("#taglist"); tl.textContent = "";
  CONFIG.tags.forEach((tag, i) => {
    const b = el("button", "tag" + (i === S.tag ? " on" : " has"), String(i + 1));
    b.title = tag.name; b.onclick = () => setTag(i); tl.append(b);
  });
  tl.append(el("span", null, currentTag().name)); tl.lastChild.id = "tagname";
  tl.lastChild.style.minWidth = Math.max(...CONFIG.tags.map(t => t.name.length)) + "ch";   // same for switching tags
  const tk = $("#tasklist"); tk.textContent = "";
  const shown = shownIds();
  Object.keys(TILES).forEach(id => {
    const on = shown.includes(id);
    const b = el("button", "task" + (on ? " on" : "") + (on && id === S.focus ? " focus" : ""));
    b.append(el("span", "ti", CONFIG.icons[id] || ""), el("span", "tn", id));
    b.title = id + (on ? " · click to hide" : " · click to show");
    b.onclick = () => toggleTile(id);
    if (on) b.onmouseenter = () => { if (id !== S.focus) setFocus(id); };   // hover an open widget's icon to select it
    tk.append(b);
  });
}
function buildPills() {
  const p = $("#pills"); p.textContent = "";
  const mk = (id, ic, val, btn) => { const e = el(btn ? "button" : "div", "pill"); if (id) e.id = id; e.append(el("span", "ic", ic), el("span", null, val)); p.append(e); return e; };
  mk("pill-net", "●", "online");
  const wxb = mk("pill-wx", "…", "--", true); wxb.title = "set or change the weather city";
  wxb.onclick = () => { showTile("weather"); openCityPicker(); };
  mk("pill-date", "▦", "");
  mk("pill-clock", "◷", "");
  [["pill-prev", "◂", "move focused widget to the previous slot  [", -1], ["pill-next", "▸", "move focused widget to the next slot  ]", 1]].forEach(([id, ic, title, dir]) => {
    const b = mk(id, ic, "", true); b.title = title; b.lastChild.remove(); b.onclick = () => moveWidget(dir);
  });
  const lb = mk("pill-layout", "▤", "", true); lb.title = "cycle layout (space) · right-click goes back";
  lb.onclick = () => cycleLayout(1); lb.oncontextmenu = e => { e.preventDefault(); cycleLayout(-1); };
  // fixed width (the font is monospace) so changing layout doesn't nudge the task icons
  lb.lastChild.style.minWidth = Math.max(...CONFIG.tags.flatMap(t => t.layouts.map(l => l.name.length))) + "ch";
  updateNet(); tickClock();
}
function buildSwatches() {
  const sw = $("#swatches"); sw.textContent = "";
  CONFIG.accents.forEach(([name, hex]) => {
    const b = el("button", "sw"); b.style.setProperty("--c", hex); b.dataset.hex = hex; b.title = name;
    b.onclick = () => applyAccent(hex, true);
    sw.append(b);
  });
}
function applyAccent(hex, save) {
  document.documentElement.style.setProperty("--accent", hex);
  document.querySelectorAll(".sw").forEach(b => b.classList.toggle("on", b.dataset.hex === hex));
  if (save) store.set("accent", hex);
}
// Network status from the browser's online/offline state (reflects the connection, not whether sites are reachable).
function updateNet() {
  const on = navigator.onLine, p = $("#pill-net");
  if (!p) return;
  p.classList.toggle("net-on", on); p.classList.toggle("net-off", !on);
  p.lastChild.textContent = on ? "online" : "offline";
}
window.addEventListener("online", () => { updateNet(); loadWeather(); loadSpace(); loadCve(); loadFeeds(); loadExposure(true); issTick(); });   // refresh stale data on reconnect
window.addEventListener("offline", updateNet);
function tickClock() {
  const n = new Date();
  if (n.toDateString() !== calDay) renderCal(); else tickZones(n);
  if (Math.floor(n / 60000) !== skyMin) renderSky();
  $("#pill-date").lastChild.textContent = n.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toLowerCase().replace(",", "");
  $("#pill-clock").lastChild.textContent = pad(n.getHours()) + ":" + pad(n.getMinutes()) + (CONFIG.clockSeconds ? ":" + pad(n.getSeconds()) : "");
}
