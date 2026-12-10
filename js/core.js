"use strict";
/* ======================================================================
   helpers
   ====================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const pad = n => String(n).padStart(2, "0");
// Only http(s) URLs may become links or be navigated to (feeds and proxies are untrusted: no javascript: etc.)
const safeUrl = u => { try { const p = new URL(String(u).trim()); return /^https?:$/.test(p.protocol) ? p.href : null; } catch (_) { return null; } };
function ago(ts) {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + "m";
  if (s < 86400) return Math.round(s / 3600) + "h";
  return Math.round(s / 86400) + "d";
}
// fetch with a timeout that also covers reading the body; as = "json" | "text".
// cache: "no-cache" revalidates with the server, so we never get a stale browser-cached copy and an
// unchanged file (e.g. the 1.5 MB CISA KEV list) comes back as a cheap 304 when the server sends an ETag.
async function fetchT(url, ms = 8000, as = "json") {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await (as === "text" ? r.text() : r.json());
  } finally { clearTimeout(to); }
}
// Scheduled refreshes that fail are retried at most every RETRY_MS (per source), not every minute.
const RETRY_MS = 5 * 60000, lastTry = {};
const attempt = name => { if (Date.now() - (lastTry[name] || 0) < RETRY_MS) return false; lastTry[name] = Date.now(); return true; };
function agoLong(ts) { const a = ago(ts); return a.endsWith("m") && +a.slice(0, -1) < 2 ? "just now" : a + " ago"; }

/* ======================================================================
   state
   ====================================================================== */
const S = {
  tag: store.get("tag", 0),
  layout: store.get("layout", {}),     // per-tag layout index
  focus: store.get("focus", "feed"),
  filter: "all",
  sel: 0,
  read: new Set(store.get("read", [])),
  hidden: store.get("hidden", {}),     // per-tag list of toggled-off tiles
  added: store.get("added", {}),       // per-tag list of extra tiles switched on from other tags
  order: store.get("order", {}),       // per-tag widget arrangement (tile ids in clockwise slot order)
  sizes: store.get("sizes", {}),       // resized track sizes, per tag + layout + arrangement of slots
};
const TILES = {};      // id -> { node, body, meta }
// Tiles that aren't on screen skip rendering and are drawn when shown (see applyLayout)
const RENDER = {}, missed = new Set();   // id -> render function; ids that missed a render while hidden
const offscreen = id => {
  if (!TILES[id] || !TILES[id].node.matches(".hidden, .collapsed")) return false;
  missed.add(id); return true;
};
const FEED_NAMES = Object.fromEntries(CONFIG.feeds.map(f => [f.id, f.name]));

// Seed feeds from the localStorage cache
// (items are re-checked with safeUrl: the cache may predate that check, or be edited by hand)
const cleanFeeds = d => d && Array.isArray(d.items) ? { ...d, items: d.items.filter(i => i && safeUrl(i.link)) } : null;
let feedData = cleanFeeds(store.get("feeds_cache", null));   // { updated, status, items } on screen

// Sync feeds, read status and weather city across tabs
window.addEventListener("storage", e => {
  if (e.key === "feeds_cache" && e.newValue) {
    try { feedData = cleanFeeds(JSON.parse(e.newValue)); renderFeed(); } catch (_) {}
  }
  if (e.key === "read" && e.newValue) {
    try { S.read = new Set(JSON.parse(e.newValue)); renderFeed(); } catch (_) {}
  }
  if (e.key === "wx_city" && !picking) loadWeather();
  if (e.key === "accent" && e.newValue) { try { applyAccent(JSON.parse(e.newValue)); } catch (_) {} }
  // Layout state changed in another tab: adopt it, so this tab's next save doesn't undo it
  if (["hidden", "added", "order", "layout", "sizes"].includes(e.key)) {
    try { S[e.key] = e.newValue ? JSON.parse(e.newValue) : {}; applyLayout(); } catch (_) {}
  }
  // Notes / converter edited in another tab: take the new value unless you're typing here (latest typing wins)
  if (e.key === "notes") {
    const ta = TILES.notes && TILES.notes.body.querySelector("textarea");
    if (ta && document.activeElement !== ta) ta.value = e.newValue ? JSON.parse(e.newValue) : "";
  }
  if (e.key === "conv" && e.newValue && !(TILES.convert && TILES.convert.body.contains(document.activeElement))) {
    try { Object.assign(CV, JSON.parse(e.newValue)); renderConvert(); } catch (_) {}
  }
});

/* ======================================================================
   tiles
   ====================================================================== */
function makeTile(id, glyph, label) {
  const node = el("section", "tile"); node.dataset.id = id;
  const head = el("header");
  const l = el("span", "l"); l.append(el("span", "acc", glyph), el("span", null, label));
  const r = el("span", "r");
  head.append(l, r);
  const body = el("div", "body");
  node.append(head, body);
  node.addEventListener("mousedown", () => setFocus(id));
  // hover selects too, but not mid-drag, and not in max/stack where focus changes the layout
  node.addEventListener("mouseenter", e => { if (!e.buttons && !solo() && id !== S.focus) setFocus(id); });
  TILES[id] = { node, body, meta: r };
  $("#grid").append(node);
  return TILES[id];
}
