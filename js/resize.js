"use strict";
/* ---- resizing ----
   Drag the gap between tiles, or shift+h/l (shift+←/→) to move the focused tile's vertical edge
   left/right and shift+k/j (shift+↑/↓) to move its horizontal edge up/down. It moves the right
   (bottom) edge, or the left (top) one when the tile is at the grid's edge.
   Sizes are kept as fr proportions per tag + layout + slot arrangement; "=" or double-clicking a gap resets them. */
const RESIZE_MIN = 80, RESIZE_STEP = 0.04, SIZES_MAX = 60;   // ... and how many resized arrangements to remember   // smallest track in px; keyboard step as a fraction of the grid
const sizeKey = spec => S.tag + "|" + currentLayout().name + "|" + spec.areas.join("/");
const frs = a => a.map(v => "minmax(0, " + v + "fr)").join(" ");
function trackSizes(spec) {
  const sz = S.sizes[sizeKey(spec)] || {}, nc = spec.areas[0].trim().split(/\s+/).length, nr = spec.areas.length;
  return {
    cols: sz.cols && sz.cols.length === nc ? frs(sz.cols) : spec.cols,
    rows: sz.rows && sz.rows.length === nr ? frs(sz.rows) : spec.rows,
  };
}
const canResize = () => !solo() && shownIds().length > 1;
const trackProp = axis => axis === "x" ? "gridTemplateColumns" : "gridTemplateRows";
function trackPx(axis) { return getComputedStyle($("#grid"))[trackProp(axis)].split(/\s+/).map(parseFloat); }
// Move divider i (between tracks i and i+1) by delta px, starting from the given track sizes.
function moveDivider(axis, i, delta, px = trackPx(axis), save = true) {
  const t = [...px], lo = -Math.max(0, t[i] - RESIZE_MIN), hi = Math.max(0, t[i + 1] - RESIZE_MIN);
  const d = Math.min(hi, Math.max(lo, delta));
  t[i] += d; t[i + 1] -= d;
  const fr = t.map(v => +v.toFixed(1));
  $("#grid").style[trackProp(axis)] = frs(fr);
  if (save) {
    const k = sizeKey(layoutSpec(shownIds())), v = { ...S.sizes[k], [axis === "x" ? "cols" : "rows"]: fr };
    delete S.sizes[k]; S.sizes[k] = v;   // re-insert: keys stay in least-recently-resized order
    const keys = Object.keys(S.sizes);
    keys.slice(0, Math.max(0, keys.length - SIZES_MAX)).forEach(x => delete S.sizes[x]);
    store.set("sizes", S.sizes);
  }
}
function resizeFocus(axis, dir) {
  if (!canResize()) return;
  const spec = layoutSpec(shownIds()), { slots, arr } = arrangement(spec), slot = slots[arr.indexOf(S.focus)];
  if (!slot) return;
  const cells = spec.areas.map(r => r.trim().split(/\s+/)), idx = [];
  cells.forEach((r, y) => r.forEach((n, x) => { if (n === slot) idx.push(axis === "x" ? x : y); }));
  const n = axis === "x" ? cells[0].length : cells.length, a = Math.min(...idx), b = Math.max(...idx);
  const i = b < n - 1 ? b : a - 1;   // far edge if there is a neighbour there, else near edge
  if (i < 0) return;                  // tile spans the whole axis
  const r = $("#grid").getBoundingClientRect();
  moveDivider(axis, i, dir * RESIZE_STEP * (axis === "x" ? r.width : r.height));
}
function resetSizes() {
  if (!canResize()) return;
  delete S.sizes[sizeKey(layoutSpec(shownIds()))]; store.set("sizes", S.sizes);
  applyLayout();
}
// Which gap (if any) the pointer is over: { axis, i } for the divider between tracks i and i+1.
function gapAt(e) {
  const g = $("#grid");
  if (e.target !== g || !canResize()) return null;
  const r = g.getBoundingClientRect(), cs = getComputedStyle(g);
  for (const [axis, pos, gap] of [["x", e.clientX - r.left, parseFloat(cs.columnGap)], ["y", e.clientY - r.top, parseFloat(cs.rowGap)]]) {
    const t = trackPx(axis);
    let p = 0;
    for (let i = 0; i < t.length - 1; i++) {
      p += t[i];
      if (pos >= p - 1 && pos <= p + gap + 1) return { axis, i };
      p += gap;
    }
  }
  return null;
}
let drag = null;
$("#grid").addEventListener("mousemove", e => {
  if (drag) return;
  const h = gapAt(e);
  $("#grid").style.cursor = h ? (h.axis === "x" ? "col-resize" : "row-resize") : "";
});
$("#grid").addEventListener("mousedown", e => {
  const h = gapAt(e); if (!h || e.button !== 0) return;
  e.preventDefault();
  drag = { ...h, start: h.axis === "x" ? e.clientX : e.clientY, px: trackPx(h.axis) };
  document.body.style.cursor = h.axis === "x" ? "col-resize" : "row-resize";
  document.body.style.userSelect = "none";
});
document.addEventListener("mousemove", e => {
  if (drag) moveDivider(drag.axis, drag.i, (drag.axis === "x" ? e.clientX : e.clientY) - drag.start, drag.px, false);
});
document.addEventListener("mouseup", e => {
  if (!drag) return;
  moveDivider(drag.axis, drag.i, (drag.axis === "x" ? e.clientX : e.clientY) - drag.start, drag.px, true);
  drag = null; document.body.style.cursor = ""; document.body.style.userSelect = "";
});
$("#grid").addEventListener("dblclick", e => { if (gapAt(e)) resetSizes(); });
