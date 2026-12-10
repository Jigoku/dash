"use strict";
/* ======================================================================
   command line
   ====================================================================== */
function go(url, newTab) { url = safeUrl(url); if (!url) return; if (newTab) window.open(url, "_blank", "noopener"); else location.href = url; }
function runCommand(raw) {
  const q = raw.trim().replace(/^[:\/]/, ""); if (!q) return;
  if (q === "r" || q === "refresh") return loadFeeds(true);
  if (/^https?:\/\//i.test(q)) return go(q);
  // localhost and IPv4 addresses (usually local services: http), with optional :port and path
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/\S*)?$/i.test(q)) return go("http://" + q);
  // domain: last label must start with a letter, so numbers like 3.14 are searched
  if (/^[\w-]+(\.[\w-]+)*\.[a-z][\w-]*(:\d+)?(\/\S*)?$/i.test(q)) return go("https://" + q);
  go(CONFIG.search + encodeURIComponent(q));
}

/* ======================================================================
   keys
   ====================================================================== */
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === "Escape" && tileDrag) { endTileDrag(false); return; }
  if (e.key === "Escape") { $("#help").classList.remove("on"); closeSettings(); if (typing) document.activeElement.blur(); return; }
  if ($("#settings").classList.contains("on")) return;   // dialog open: ignore shortcuts
  if (typing) return;
  if (e.key === "Enter" && e.ctrlKey && !e.metaKey && !e.altKey && S.focus === "feed") {   // ctrl+enter: open in a new tab
    const items = visibleItems(), it = items[S.sel];
    if (it) { e.preventDefault(); markRead(it.link, $("#rows") && $("#rows").children[S.sel]); go(it.link, true); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === "?") { $("#help").classList.toggle("on"); return; }
  if (k === "/" || k === ":") { e.preventDefault(); $("#cmdin").focus(); return; }
  if (/^[1-9]$/.test(k)) return setTag(+k - 1);
  if (k === "[" || k === "]") { e.preventDefault(); return moveWidget(k === "]" ? 1 : -1); }
  if (k === " ") { e.preventDefault(); return cycleLayout(); }
  if (k === "=") return resetSizes();
  const rz = e.shiftKey && { H: ["x", -1], ArrowLeft: ["x", -1], L: ["x", 1], ArrowRight: ["x", 1],
    K: ["y", -1], ArrowUp: ["y", -1], J: ["y", 1], ArrowDown: ["y", 1] }[k];
  if (rz) { e.preventDefault(); return resizeFocus(...rz); }
  const dir = { h: [-1, 0], ArrowLeft: [-1, 0], l: [1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (dir) { e.preventDefault(); return moveFocus(...dir); }

  if (S.focus === "feed") {
    const items = visibleItems(), rows = $("#rows");
    if (k === "j" || k === "k") {
      e.preventDefault(); S.sel = Math.min(items.length - 1, Math.max(0, S.sel + (k === "j" ? 1 : -1)));
      highlightSel(); const r = rows && rows.children[S.sel]; if (r) r.scrollIntoView({ block: "nearest" }); return;
    }
    if (k === "Enter" && items[S.sel]) { markRead(items[S.sel].link); return go(items[S.sel].link, e.shiftKey); }
    if (k === "f") {
      const ids = ["all", ...CONFIG.feeds.map(f => f.id)]; S.filter = ids[(ids.indexOf(S.filter) + 1) % ids.length]; S.sel = 0; feedTop = 0; return renderFeed();
    }
    if (k === "m" && items[S.sel]) {
      e.preventDefault();
      toggleRead(items[S.sel].link, rows && rows.children[S.sel]);
      return;
    }
    if (k === "r") {
      e.preventDefault(); return loadFeeds(true);
    }
  } else if (k === "j" || k === "k") {
    e.preventDefault();
    const b = TILES[S.focus].body, cols = b.querySelectorAll(".cve-col");   // cve tile scrolls its two columns
    (cols.length ? [...cols] : [b]).forEach(x => x.scrollBy(0, k === "j" ? 60 : -60)); return;
  }

  if (S.focus === "links") {
    for (const [, list] of CONFIG.links) for (const [key, , url] of list) if (key === k) return go(url);
  }
});
$("#cmdin").addEventListener("keydown", e => { if (e.key === "Enter") { runCommand(e.target.value); e.target.value = ""; } });
$("#help").addEventListener("click", () => $("#help").classList.remove("on"));

/* ---- settings dialog ---- */
const RESET_KEYS = ["tag", "layout", "focus", "hidden", "added", "order", "sizes", "accent", "conv", "wx_city", "read", "feeds_cache", "feeds_fetching_lock", "sw_cache", "cve_cache", "iss_cache", "expo_cache"];
function openSettings() { $("#reset-confirm").classList.remove("on"); $("#settings").classList.add("on"); }
function closeSettings() { $("#settings").classList.remove("on"); }
$("#cog").addEventListener("click", openSettings);
$("#settings").addEventListener("click", e => { if (e.target.id === "settings") closeSettings(); });   // click the dimmed backdrop
$("#reset-ask").addEventListener("click", () => $("#reset-confirm").classList.add("on"));
$("#reset-no").addEventListener("click", () => $("#reset-confirm").classList.remove("on"));
$("#reset-yes").addEventListener("click", () => {
  try {
    const keys = [...RESET_KEYS];
    if ($("#reset-notes").checked) keys.push("notes");
    Object.keys(localStorage).filter(k => k.startsWith("wx:")).forEach(k => keys.push(k));   // cached forecasts
    keys.forEach(k => localStorage.removeItem(k));
  } catch (_) {}
  location.reload();
});
