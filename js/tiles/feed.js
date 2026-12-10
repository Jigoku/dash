"use strict";
/* ---- feed ---- */
let isFetchingFeeds = false;
let feedTop = 0;   // last scroll position of the feed (a hidden tile reads 0, so track it as it scrolls)

function cleanFeedText(text) {
  if (!text) return "";
  const d = document.createElement("textarea");
  d.innerHTML = text;
  return d.value.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function parseFeedXml(xmlStr) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlStr, "text/xml");
  const parseErr = doc.querySelector("parsererror");
  const root = parseErr ? (new DOMParser()).parseFromString(xmlStr, "text/html") : doc;
  const items = [];
  const entries = root.querySelectorAll("item, entry");
  for (const node of entries) {
    let title = "", link = "", date = null;
    for (const ch of node.children) {
      const name = (ch.localName || ch.tagName || "").toLowerCase();
      if (name === "title" && !title) {
        title = cleanFeedText(ch.textContent);
      } else if (name === "link") {
        const href = ch.getAttribute("href");
        const rel = ch.getAttribute("rel");
        if (href) {
          if (!link || rel === "alternate") link = href;
        } else if (ch.textContent.trim() && !link) {
          link = ch.textContent.trim();
        }
      } else if (["pubdate", "published", "updated", "date"].includes(name) && !date) {
        const d = Date.parse(ch.textContent.trim());
        if (!isNaN(d)) date = Math.floor(d / 1000);
      }
    }
    if (!link) {
      const guid = node.querySelector("guid");
      if (guid && /^https?:\/\//i.test(guid.textContent.trim())) link = guid.textContent.trim();
    }
    link = safeUrl(link);
    if (title && link) {
      items.push({ title, link, ts: date });
    }
  }
  return items;
}

// Items without a date get ts: null here; loadFeeds fills in when each was first seen.
async function fetchFeedItems(feed, perFeed = 40) {
  const fromXml = text => parseFeedXml(text).slice(0, perFeed).map(it => ({ ...it, src: feed.id }));

  // 1. Direct fetch (works if server sends open CORS, like theregister.com)
  try { const items = fromXml(await fetchT(feed.url, 4000, "text")); if (items.length) return items; } catch (_) {}

  // 2. RSS-to-JSON API (fast, handles standard RSS/Atom feeds from file://)
  try {
    const data = await fetchT("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed.url), 6000);
    if (data.status === "ok" && data.items && data.items.length) {
      return data.items.filter(it => safeUrl(it.link)).slice(0, perFeed).map(it => {
        let ts = null;
        if (it.pubDate) {   // rss2json gives "YYYY-MM-DD hh:mm:ss" in UTC
          const d = Date.parse(it.pubDate.replace(" ", "T") + (it.pubDate.includes("Z") || it.pubDate.includes("+") ? "" : "Z"));
          const d2 = isNaN(d) ? Date.parse(it.pubDate) : d;
          if (!isNaN(d2)) ts = Math.floor(d2 / 1000);
        }
        return { title: cleanFeedText(it.title), link: safeUrl(it.link), ts, src: feed.id };
      });
    }
  } catch (_) {}

  // 3. Raw XML through the CORS proxies in CONFIG (bypasses rss2json rate limits)
  for (const wrap of CONFIG.corsProxies) {
    try { const items = fromXml(await fetchT(wrap(feed.url), 7000, "text")); if (items.length) return items; } catch (_) {}
  }

  throw new Error("Unable to fetch feed");
}

async function loadFeeds(force = false, quiet = false) {
  if (isFetchingFeeds) return;
  const cached = store.get("feeds_cache", null);
  const nowSec = Math.floor(Date.now() / 1000);
  const cacheMin = CONFIG.feedCacheMin || 30;

  // If cache is fresh, do NOT fetch on new tabs
  if (!force && cached && cached.updated && (nowSec - cached.updated < cacheMin * 60)) {
    return;
  }

  // Prevent duplicate concurrent fetches across tabs
  const lock = store.get("feeds_fetching_lock", 0);
  if (!force && (Date.now() - lock < 60000)) {
    return;
  }
  if (quiet && !attempt("feeds")) return;
  store.set("feeds_fetching_lock", Date.now());

  isFetchingFeeds = true;
  if (TILES.feed) renderFeed();

  const allItems = [];
  const status = {};
  const perFeed = CONFIG.perFeed || 40;

  await Promise.allSettled(CONFIG.feeds.map(async feed => {
    if (!feed.url) return;
    try {
      const items = await fetchFeedItems(feed, perFeed);
      allItems.push(...items);
      status[feed.id] = { ok: true, count: items.length };
    } catch (err) {
      status[feed.id] = { ok: false, error: String(err).slice(0, 100) };
    }
  }));

  isFetchingFeeds = false;
  store.set("feeds_fetching_lock", 0);

  // Re-read the cache: another tab may have refreshed it meanwhile
  const prev = (cleanFeeds(store.get("feeds_cache", null)) || feedData || {}).items || [];
  // Undated items keep the time they were first seen, so they don't jump back to the top as "new" every refresh
  const seen = new Map(prev.map(i => [i.link, i.ts]));
  allItems.forEach(i => { if (!i.ts) i.ts = seen.get(i.link) || nowSec; });
  // A feed that failed this time keeps its items from the last good fetch
  CONFIG.feeds.forEach(f => {
    if (status[f.id] && !status[f.id].ok) allItems.push(...prev.filter(i => i.src === f.id));
  });

  if (Object.values(status).some(x => x.ok) && allItems.length > 0) {   // all failed: keep the old cache and its age
    allItems.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const links = new Set();   // the same story can be in several feeds: keep the newest copy
    const items = allItems.filter(i => !links.has(i.link) && links.add(i.link));
    const payload = { updated: nowSec, status, items };
    feedData = payload;
    store.set("feeds_cache", payload);
  }
  renderFeed();
}

function visibleItems() {
  const d = feedData;
  if (!d || !d.items) return [];
  return d.items.filter(i => S.filter === "all" || i.src === S.filter).slice(0, CONFIG.feedLimit);
}
function renderFeed() {
  if (offscreen("feed")) return;
  const t = TILES.feed, d = feedData;
  t.body.textContent = ""; t.body.id = "feedbody";
  if (!d || !d.items || !d.items.length) {
    t.meta.textContent = isFetchingFeeds ? "updating…" : "no data";
    const m = el("div", "dim"); m.style.padding = "8px";
    if (isFetchingFeeds) {
      m.append("fetching feeds in background…");
    } else {
      m.append("no feeds cached · ");
      const btn = el("button", "acc", "fetch now");
      btn.onclick = () => loadFeeds(true);
      m.append(btn);
    }
    t.body.append(m); return;
  }
  const items = visibleItems();
  updateUnreadCount();

  const f = el("div"); f.id = "filters";
  [["all", "all"], ...CONFIG.feeds.map(x => [x.id, x.name])].forEach(([id, name]) => {
    const st = d.status && d.status[id], failed = st && !st.ok;
    const c = el("button", "chip" + (S.filter === id ? " on" : "") + (failed ? " fail" : ""), name);
    if (failed) c.title = "last fetch failed: " + (st.error || "unknown error") + " · showing older items";
    c.onclick = () => { S.filter = id; S.sel = 0; feedTop = 0; renderFeed(); };
    f.append(c);
  });
  const list = el("div"); list.id = "rows";
  if (S.sel >= items.length) S.sel = Math.max(0, items.length - 1);
  items.forEach((it, i) => {
    const a = el("a", "row" + (S.read.has(it.link) ? " read" : "") + (i === S.sel ? " sel" : ""));
    a.href = it.link; a.title = it.title; a.dataset.i = i;
    a.append(el("span", "age", ago(it.ts)), el("span", "src", FEED_NAMES[it.src] || it.src), el("span", "ttl", it.title));
    list.append(a);
  });
  // one set of listeners for the whole list (rows carry their index in data-i)
  const rowOf = e => e.target.closest && e.target.closest(".row");
  const read = e => { const a = rowOf(e); if (a && items[a.dataset.i]) markRead(items[a.dataset.i].link, a); };
  list.addEventListener("click", read);
  list.addEventListener("auxclick", e => { if (e.button === 1) read(e); });   // middle-click opens in a new tab
  list.addEventListener("mouseover", e => { const a = rowOf(e); if (a && +a.dataset.i !== S.sel) { S.sel = +a.dataset.i; highlightSel(); } });
  t.body.append(f, list);
  const cols2 = !!currentLayout().feedCols;
  list.style.columnCount = cols2 ? 2 : ""; list.style.columnGap = cols2 ? "14px" : ""; list.style.columnRule = cols2 ? "1px solid var(--border)" : "";
  t.body.scrollTop = feedTop;   // keep the reading position across rebuilds
}
// Timer tick: refresh the "5m" ages and the header in place, without rebuilding the list.
function tickFeedAges() {
  const rows = $("#rows"), items = visibleItems();
  if (!rows || rows.children.length !== items.length) return renderFeed();
  items.forEach((it, i) => { rows.children[i].firstChild.textContent = ago(it.ts); });
  updateUnreadCount();
}
function highlightSel() {
  const rows = $("#rows"); if (!rows) return;
  const prev = rows.querySelector(".row.sel"), cur = rows.children[S.sel];
  if (prev === cur) return;
  if (prev) prev.classList.remove("sel");
  if (cur) cur.classList.add("sel");
}
function updateUnreadCount() {
  const t = TILES.feed, d = feedData;
  if (!t || !d || !d.items) return;
  const items = visibleItems();
  const unread = items.filter(i => !S.read.has(i.link)).length;
  t.meta.textContent = unread + " unread · updated " + agoLong(d.updated) + (isFetchingFeeds ? " · updating…" : "");
  t.meta.classList.toggle("alert", Date.now() / 1000 - d.updated > 6 * 3600);
}
function markRead(link, rowEl) {
  S.read.add(link);
  store.set("read", [...S.read].slice(-1500));
  if (rowEl) rowEl.classList.add("read");
  updateUnreadCount();
}
function toggleRead(link, rowEl) {
  if (S.read.has(link)) S.read.delete(link); else S.read.add(link);
  store.set("read", [...S.read].slice(-1500));
  if (rowEl) rowEl.classList.toggle("read", S.read.has(link));
  updateUnreadCount();
}
