"use strict";
/* ---- links ---- */
function renderLinks() {
  const t = TILES.links; t.body.textContent = ""; t.meta.textContent = "press key when focused";
  CONFIG.links.forEach(([cat, list]) => {
    const box = el("div", "linkcat"); box.append(el("h4", null, "─ " + cat));
    list.forEach(([k, name, url]) => {
      const a = el("a", "lnk"); a.href = url; a.append(el("kbd", null, k), el("span", null, name)); box.append(a);
    });
    t.body.append(box);
  });
}
