"use strict";
/* ======================================================================
   layout + focus
   ====================================================================== */
const isHidden = id => (S.hidden[S.tag] || []).includes(id);

// Layouts with one big widget, chosen by focus: "max" (alone) and "stack" (others as title bars).
const solo = () => ["max", "stack"].includes(currentLayout().name);

// Tiles actually on screen for the current tag + layout.
function visIds() {
  const L = currentLayout();
  const base = (L.only || currentTag().tiles).filter(id => !isHidden(id));
  // tiles added from other tags (not in layouts that deliberately show only some tiles)
  const extra = L.only ? [] : (S.added[S.tag] || []).filter(id => TILES[id] && !base.includes(id) && !currentTag().tiles.includes(id));
  return [...base, ...extra];
}
function shownIds() {
  const vis = visIds();
  if (currentLayout().name === "max") return vis.includes(S.focus) ? [S.focus] : vis.slice(0, 1);
  return vis;
}

// Slot names of a grid-template-areas spec, ordered clockwise around the grid
// (starting from the left edge), so rotating walks tiles around the screen.
function clockwiseSlots(areas) {
  const rows = areas.map(r => r.trim().split(/\s+/)), pos = {};
  rows.forEach((r, y) => r.forEach((n, x) => { (pos[n] = pos[n] || []).push([x, y]); }));
  const cx = (Math.max(...rows.map(r => r.length)) - 1) / 2, cy = (rows.length - 1) / 2;
  const key = n => {
    const p = pos[n], mx = p.reduce((s, q) => s + q[0], 0) / p.length - cx, my = p.reduce((s, q) => s + q[1], 0) / p.length - cy;
    return [((Math.atan2(my, mx) - Math.PI) % (2 * Math.PI) + 2 * Math.PI + 1e-9) % (2 * Math.PI), Math.hypot(mx, my)];
  };
  return Object.keys(pos).sort((a, b) => { const A = key(a), B = key(b); return A[0] - B[0] || A[1] - B[1]; });
}

// The grid spec for what's showing: a hand-written preset (cols/areas) while the tag shows exactly its own
// tiles, otherwise generated: tile = master + stack, fair = even grid, spiral = fibonacci spiral.
function layoutSpec(shown) {
  const L = currentLayout(), full = L.only || currentTag().tiles;
  const same = shown.length === full.length && full.every(id => shown.includes(id));
  const kind = L.kind || (L.name === "fair" || L.name === "spiral" ? L.name : "tile");
  return L.areas && same ? L : autoLayout(shown, kind);
}

// Widget arrangement: slots are listed clockwise; arr[j] is the tile placed in slots[j].
// The saved order is kept as far as it still applies (hidden tiles drop out, new ones go last).
function arrangement(spec) {
  const slots = clockwiseSlots(spec.areas);
  const saved = (S.order[S.tag] || []).filter(id => slots.includes(id));
  return { slots, arr: [...saved, ...slots.filter(id => !saved.includes(id))] };
}

// [ / ]: the focused widget swaps places with the previous / next one in the list (wraps round).
// In "max" and "stack" one widget is big, so the keys step through the widgets instead.
function moveWidget(dir) {
  if (solo()) {
    const vis = visIds(); if (!vis.length) return;
    S.focus = vis[(Math.max(0, vis.indexOf(S.focus)) + dir + vis.length) % vis.length];
    store.set("focus", S.focus);
  } else {
    const shown = shownIds(); if (shown.length < 2) return;
    const { arr } = arrangement(layoutSpec(shown));
    const i = arr.indexOf(S.focus); if (i < 0) return;
    const j = (i + dir + arr.length) % arr.length;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    S.order[S.tag] = arr; store.set("order", S.order);
  }
  applyLayout();
}

// Swap two widgets' places (title-bar drag), keeping the rest of the arrangement.
function swapWidgets(a, b) {
  const shown = shownIds(); if (a === b || !shown.includes(a) || !shown.includes(b)) return;
  const { arr } = arrangement(layoutSpec(shown)), i = arr.indexOf(a), j = arr.indexOf(b);
  if (i < 0 || j < 0) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  S.order[S.tag] = arr; store.set("order", S.order);
  S.focus = a; store.set("focus", a);
  applyLayout();
}

// Title-bar drag: press on a tile's header, move past a few pixels, drop on another tile to swap them.
// Esc cancels. Buttons and links in the header (like the weather city) still click normally.
let tileDrag = null;
// Native title tooltips can't be styled away, so park them while a drag is active.
function stashTitles() {
  document.querySelectorAll("[title]").forEach(n => { n.dataset.dragTitle = n.title; n.removeAttribute("title"); });
}
function restoreTitles() {
  document.querySelectorAll("[data-drag-title]").forEach(n => {
    if (!n.hasAttribute("title")) n.title = n.dataset.dragTitle;   // a re-render mid-drag may have set a newer one
    delete n.dataset.dragTitle;
  });
}
function endTileDrag(drop) {
  const d = tileDrag; if (!d) return;
  tileDrag = null;
  document.body.classList.remove("dragging");
  if (d.active) restoreTitles();
  document.querySelectorAll(".drag-src, .drag-dst").forEach(n => n.classList.remove("drag-src", "drag-dst"));
  const lbl = $("#drag-label"); if (lbl) lbl.remove();
  if (drop && d.active && d.over) swapWidgets(d.id, d.over);
}
$("#grid").addEventListener("pointerdown", e => {
  const head = e.target.closest && e.target.closest(".tile > header");
  if (!head || e.button !== 0 || e.target.closest("button, a, input, select, textarea")) return;
  if (solo() || shownIds().length < 2) return;
  tileDrag = { id: head.parentNode.dataset.id, x: e.clientX, y: e.clientY, active: false, over: null };
});
document.addEventListener("pointermove", e => {
  const d = tileDrag; if (!d) return;
  if (!d.active) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;   // a click, not a drag (yet)
    d.active = true;
    document.body.classList.add("dragging");
    stashTitles();
    TILES[d.id].node.classList.add("drag-src");
    const lbl = el("div", null, (CONFIG.icons[d.id] || "") + " " + d.id); lbl.id = "drag-label"; document.body.append(lbl);
  }
  const lbl = $("#drag-label"); lbl.style.left = e.clientX + "px"; lbl.style.top = e.clientY + "px";
  const under = document.elementFromPoint(e.clientX, e.clientY), tile = under && under.closest(".tile");
  const over = tile && tile.dataset.id !== d.id ? tile.dataset.id : null;
  if (over !== d.over) {
    if (d.over) TILES[d.over].node.classList.remove("drag-dst");
    if (over) TILES[over].node.classList.add("drag-dst");
    d.over = over;
  }
});
document.addEventListener("pointerup", () => endTileDrag(true));
document.addEventListener("pointercancel", () => endTileDrag(false));
window.addEventListener("blur", () => endTileDrag(false));

// Layout used when some tiles are toggled off: feed gets the big left column,
// everything else stacks to the right; with no feed, tiles share a simple grid.
function autoLayout(ids, kind = "tile") {
  // feed (if shown) is always the first / "master" tile
  const order = ids.includes("feed") ? ["feed", ...ids.filter(i => i !== "feed")] : [...ids];
  const n = order.length;
  if (n === 1) return { cols: "1fr", rows: "1fr", areas: [order[0]] };

  if (kind === "fair") {            // even grid, as square as possible
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), areas = [];
    for (let r = 0; r < rows; r++) {
      const row = order.slice(r * cols, (r + 1) * cols);
      while (row.length < cols) row.push(row[row.length - 1]);   // last tile spans the gap
      areas.push(row.join(" "));
    }
    return { cols: "repeat(" + cols + ", 1fr)", rows: "repeat(" + rows + ", 1fr)", areas };
  }

  if (kind === "spiral") {          // fibonacci spiral: each tile takes half of what's left, turning clockwise
    const N = 1 << Math.ceil((n - 1) / 2), rect = {};
    let x = 0, y = 0, w = N, h = N;
    order.forEach((id, i) => {
      if (i === n - 1) { rect[id] = [x, y, w, h]; return; }
      const d = "LTRB"[i % 4];      // left, top, right, bottom, ...
      if (d === "L") { rect[id] = [x, y, w / 2, h]; x += w / 2; w /= 2; }
      else if (d === "T") { rect[id] = [x, y, w, h / 2]; y += h / 2; h /= 2; }
      else if (d === "R") { rect[id] = [x + w / 2, y, w / 2, h]; w /= 2; }
      else { rect[id] = [x, y + h / 2, w, h / 2]; h /= 2; }
    });
    const areas = [];
    for (let r = 0; r < N; r++) {
      const row = [];
      for (let c = 0; c < N; c++) {
        row.push(order.find(id => { const [x0, y0, w0, h0] = rect[id]; return c >= x0 && c < x0 + w0 && r >= y0 && r < y0 + h0; }));
      }
      areas.push(row.join(" "));
    }
    return { cols: "repeat(" + N + ", 1fr)", rows: "repeat(" + N + ", 1fr)", areas };
  }

  // "tile": master on the left, the rest stacked on the right (two columns once there are many)
  const [master, ...rest] = order, rc = rest.length > 3 ? 2 : 1, rows = Math.ceil(rest.length / rc), areas = [];
  for (let r = 0; r < rows; r++) {
    const row = rest.slice(r * rc, (r + 1) * rc);
    while (row.length < rc) row.push(row[row.length - 1]);
    areas.push([master, ...row].join(" "));
  }
  return { cols: (rc === 1 ? "1.6fr" : "3fr") + " " + "1fr ".repeat(rc).trim(), rows: "repeat(" + rows + ", 1fr)", areas };
}

// Any tile can be shown on any tag: a tag's own tiles toggle via "hidden",
// tiles from other tags toggle via "added".
function toggleTile(id) {
  const L = currentLayout(), native = currentTag().tiles.includes(id);
  const hid = new Set(S.hidden[S.tag] || []), add = new Set(S.added[S.tag] || []);
  const show = () => { if (native) hid.delete(id); else add.add(id); S.focus = id; };
  if (L.name === "max" || (L.only && !L.only.includes(id))) {
    // this layout can't show it alongside others: bring it into view instead
    show();
    if (L.name !== "max") { S.layout[S.tag] = 0; store.set("layout", S.layout); }
  } else if (shownIds().includes(id)) {
    if (native) hid.add(id); else add.delete(id);
  } else show();
  S.hidden[S.tag] = [...hid]; S.added[S.tag] = [...add];
  store.set("hidden", S.hidden); store.set("added", S.added); store.set("focus", S.focus);
  applyLayout();
}

function applyLayout() {
  const L = currentLayout(), grid = $("#grid");
  const shown = shownIds();
  if (shown.length && !shown.includes(S.focus)) S.focus = shown[0];
  const stack = L.name === "stack" && shown.length > 1;
  Object.entries(TILES).forEach(([id, t]) => {
    t.node.classList.toggle("hidden", !shown.includes(id));
    t.node.classList.toggle("collapsed", stack && id !== S.focus);
    t.node.style.gridArea = solo() ? "t" : id;
  });
  if (stack) {
    // focused widget fills the left; the rest are title bars, top to bottom, in the tag's order
    const bars = shown.filter(id => id !== S.focus);
    grid.style.gridTemplateColumns = "minmax(0, 3fr) minmax(0, 1fr)";
    grid.style.gridTemplateRows = "repeat(" + bars.length + ", auto) 1fr";
    grid.style.gridTemplateAreas = "none";
    TILES[S.focus].node.style.gridArea = "1 / 1 / -1 / 2";
    bars.forEach((id, i) => { TILES[id].node.style.gridArea = (i + 1) + " / 2 / " + (i + 2) + " / 3"; });
  } else if (L.name === "max" || L.name === "stack" || !shown.length) {
    grid.style.gridTemplateColumns = "1fr"; grid.style.gridTemplateRows = "1fr"; grid.style.gridTemplateAreas = '"t"';
  } else {
    // preset layout when nothing is toggled off, otherwise an auto layout for what's left
    const spec = layoutSpec(shown), tr = trackSizes(spec);
    grid.style.gridTemplateColumns = tr.cols; grid.style.gridTemplateRows = tr.rows;
    grid.style.gridTemplateAreas = spec.areas.map(r => '"' + r + '"').join(" ");
    const { slots, arr } = arrangement(spec);   // tile arr[j] goes in slot slots[j]
    slots.forEach((slot, j) => { if (TILES[arr[j]]) TILES[arr[j]].node.style.gridArea = slot; });
  }
  const lb = $("#pill-layout"); if (lb) lb.lastChild.textContent = L.name;
  missed.delete("feed"); renderFeed();   // always: the layout decides its columns
  [...missed].forEach(id => { if (shown.includes(id) && !TILES[id].node.classList.contains("collapsed")) { missed.delete(id); RENDER[id](); } });
  renderWibar(); paintFocus();
}
function cycleLayout(step = 1) {
  const n = currentTag().layouts.length;
  S.layout[S.tag] = (((S.layout[S.tag] || 0) + step) % n + n) % n; store.set("layout", S.layout);
  applyLayout();
}
function setTag(i) {
  if (i < 0 || i >= CONFIG.tags.length) return;
  S.tag = i; store.set("tag", i);
  applyLayout();   // moves focus to a visible tile if needed
}
function setFocus(id) {
  if (!TILES[id] || TILES[id].node.classList.contains("hidden")) return;
  const was = S.focus; S.focus = id; store.set("focus", id);
  if (solo() && id !== was) applyLayout(); else { paintFocus(); renderWibar(); }
}
// Bring a tile into view and focus it: as it is, or by switching to the first tag that has it,
// or (if no tag lists it) by adding it to this tag.
function showTile(id) {
  if (!TILES[id]) return;
  if (!TILES[id].node.classList.contains("hidden")) return setFocus(id);
  if (currentLayout().name === "max" && visIds().includes(id)) { S.focus = id; store.set("focus", id); return applyLayout(); }
  const i = CONFIG.tags.findIndex(t => t.tiles.includes(id));
  if (i >= 0) { S.focus = id; store.set("focus", id); setTag(i); if (TILES[id].node.classList.contains("hidden")) toggleTile(id); }
  else toggleTile(id);
}
function paintFocus() {
  Object.entries(TILES).forEach(([id, t]) => t.node.classList.toggle("focus", id === S.focus));
}
function moveFocus(dx, dy) {
  if (currentLayout().name === "stack") return moveWidget(dx || dy);
  const cur = TILES[S.focus]; if (!cur) return;
  const a = cur.node.getBoundingClientRect(), ac = [a.left + a.width / 2, a.top + a.height / 2];
  let best = null, bd = Infinity;
  Object.entries(TILES).forEach(([id, t]) => {
    if (id === S.focus || t.node.classList.contains("hidden")) return;
    const r = t.node.getBoundingClientRect(), c = [r.left + r.width / 2, r.top + r.height / 2];
    const vx = c[0] - ac[0], vy = c[1] - ac[1];
    if (dx && Math.sign(vx) !== dx) return;
    if (dy && Math.sign(vy) !== dy) return;
    const d = dx ? Math.abs(vx) + Math.abs(vy) * 2.5 : Math.abs(vy) + Math.abs(vx) * 2.5;
    if (d < bd) { bd = d; best = id; }
  });
  if (best) setFocus(best);
}
