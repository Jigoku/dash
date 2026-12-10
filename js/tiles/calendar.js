"use strict";
/* ---- calendar ---- */
let calDay = "";   // date the calendar was drawn for
const tickZones = (n = new Date()) => document.querySelectorAll(".zt").forEach(z => {
  z.textContent = n.toLocaleTimeString("en-GB", { timeZone: z.dataset.tz, hour: "2-digit", minute: "2-digit" });
});
function renderCal() {
  const t = TILES.cal, now = new Date(), y = now.getFullYear(), m = now.getMonth();
  calDay = now.toDateString();
  t.body.textContent = "";
  const doy = Math.floor((now - new Date(y, 0, 0)) / 86400000);
  const total = (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 366 : 365;
  t.meta.textContent = now.toLocaleDateString("en-GB", { month: "long", year: "numeric" }).toLowerCase();
  const g = el("div", "cal");
  ["m", "t", "w", "t", "f", "s", "s"].forEach(d => g.append(el("div", "h", d)));
  const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < first; i++) g.append(el("div", "d"));
  for (let d = 1; d <= days; d++) g.append(el("div", "d" + (d === now.getDate() ? " today" : ""), d));
  const info = el("div", "kv"); info.style.marginTop = "10px";
  info.append(el("span", null, "day"), el("span", null, doy + " / " + total));
  CONFIG.extraZones.forEach(([n, tz]) => {
    const z = el("span", "zt"); z.dataset.tz = tz;   // filled in (and kept current) by tickClock
    info.append(el("span", null, n), z);
  });
  t.body.append(g, info);
  tickZones(now);
}
