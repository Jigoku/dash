"use strict";
/* ---- iss: live position of the International Space Station (api.wheretheiss.at) ---- */
// Land on a 2° grid from Natural Earth 110m (public domain): 180 x 90 cells, one bit each, row 0 at 90°N, column 0 at 180°W
// LAND_B64 (the land/sea bitmap) lives in js/data/land.js
let landBits = null;
const isLand = (r, c) => {
  landBits = landBits || Uint8Array.from(atob(LAND_B64), ch => ch.charCodeAt(0));
  const i = r * 180 + c; return (landBits[i >> 3] >> (7 - (i & 7))) & 1;
};
const ISS_API = "https://api.wheretheiss.at/v1";
let iss = store.get("iss_cache", null) || { pos: null, track: [], trackT: 0, over: null, overT: 0 };
let issErr = false, issBusy = false;
const pause = ms => new Promise(r => setTimeout(r, ms));
const issShown = () => TILES.iss && !TILES.iss.node.classList.contains("hidden");

async function loadIss() {
  if (issBusy) return;
  issBusy = true;
  try {
    const p = await fetchT(ISS_API + "/satellites/25544", 6000);
    iss.pos = { lat: p.latitude, lon: p.longitude, alt: p.altitude, vel: p.velocity, sun: p.visibility === "daylight", fp: p.footprint, t: p.timestamp * 1000 };
    issErr = false;
    renderIss();
    // the API allows about one request a second: space out the occasional extra lookups
    if (Date.now() - iss.overT > 60000) {
      iss.overT = Date.now(); await pause(1100);
      try {
        const o = await fetchT(ISS_API + "/coordinates/" + p.latitude.toFixed(3) + "," + p.longitude.toFixed(3), 6000);
        iss.over = o.country_code && o.country_code !== "??" ? o.country_code : null;
      } catch (_) {}
    }
    if (Date.now() - iss.trackT > 10 * 60000) {   // ground track: 50 min back to 45 min ahead, every 5 min
      const now = Math.floor(Date.now() / 1000), ts = k => Array.from({ length: 10 }, (_, i) => now + (k + i) * 300).join(",");
      await pause(1100); const a = await fetchT(ISS_API + "/satellites/25544/positions?timestamps=" + ts(-10), 6000);
      await pause(1100); const b = await fetchT(ISS_API + "/satellites/25544/positions?timestamps=" + ts(0), 6000);
      iss.track = [...a, ...b].map(q => [q.latitude, q.longitude, q.timestamp * 1000]); iss.trackT = Date.now();
    }
    store.set("iss_cache", iss);
  } catch (_) { issErr = true; }
  issBusy = false;
  renderIss();
}
function issTick() { if (issShown() && !document.hidden) loadIss(); }

const regionName = cc => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc); } catch (_) { return cc; } };
const latText = v => Math.abs(v).toFixed(1) + "°" + (v >= 0 ? "N" : "S"), lonText = v => Math.abs(v).toFixed(1) + "°" + (v >= 0 ? "E" : "W");
// great-circle distance in km
function kmBetween(a1, o1, a2, o2) {
  const p1 = a1 * RAD, p2 = a2 * RAD, dp = p2 - p1, dl = (o2 - o1) * RAD;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function renderIss() {
  if (offscreen("iss")) return;
  const t = TILES.iss, p = iss.pos;
  if (!t.body.querySelector(".iss-map")) {   // built once, so the dot can glide between fixes
    t.body.textContent = ""; t.body.classList.add("issbody");
    const map = el("div", "iss-map"); map.append(el("canvas"), el("div", "iss-dot"));
    t.body.append(map, el("div", "kv"));
    new ResizeObserver(() => drawIss(true)).observe(map);
  }
  drawIss(false);
  const kv = t.body.querySelector(".kv"); kv.textContent = "";
  const add = (k, v, cls) => kv.append(el("span", null, k), el("span", cls, v));
  if (!p) {
    t.meta.textContent = issErr ? "offline" : "loading…";
    add("iss", issErr ? "can't reach api.wheretheiss.at" : "fetching position…", issErr ? "alert" : "dim");
    return;
  }
  add("pos", latText(p.lat) + " " + lonText(p.lon) + " · " + (iss.over ? "over " + regionName(iss.over) : "over open sea"));
  add("alt", Math.round(p.alt) + " km · " + Math.round(p.vel).toLocaleString("en-GB") + " km/h");
  add("light", p.sun ? "in sunlight" : "in Earth's shadow");
  const city = getCity();
  if (city) {
    const km = kmBetween(city.lat, city.lon, p.lat, p.lon), inView = km < p.fp / 2;
    add("you", Math.round(km).toLocaleString("en-GB") + " km from " + city.name + (inView ? " · above your horizon" : ""), inView ? "acc" : null);
  }
  const age = Date.now() - p.t;
  t.meta.textContent = issErr || age > 60000 ? "last fix " + agoLong(p.t / 1000) : "live · " + CONFIG.iss.everySec + "s";
  t.meta.classList.toggle("alert", issErr);
}

// Dotted map (land lit by day, dim at night), ground track, the area that can see the station, and you.
function drawIss(resized) {
  const map = TILES.iss.body.querySelector(".iss-map"); if (!map) return;
  const cv = map.firstChild, dot = map.lastChild, W = map.clientWidth, H = map.clientHeight;
  if (!W || !H) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const mw = Math.min(W, H * 2), mh = mw / 2, ox = (W - mw) / 2, oy = (H - mh) / 2;
  const X = lon => ox + (lon + 180) / 360 * mw, Y = lat => oy + (90 - lat) / 180 * mh;
  const g = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
  const text = css.getPropertyValue("--text").trim(), accent = css.getPropertyValue("--accent").trim();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

  // land dots, grouped by light so each group is one fill
  const s = subsolar(Date.now()), sd = s.lat * RAD, r = Math.max(0.7, mw / 180 * 0.32);
  const groups = [[], [], []];   // day, twilight, night
  for (let row = 0; row < 90; row++) {
    const lat = (89 - row * 2) * RAD, a = Math.sin(lat) * Math.sin(sd), b = Math.cos(lat) * Math.cos(sd);
    for (let col = 0; col < 180; col++) {
      if (!isLand(row, col)) continue;
      const lon = -179 + col * 2, sunAlt = Math.asin(a + b * Math.cos((lon - s.lon) * RAD)) / RAD;
      groups[sunAlt > 0 ? 0 : sunAlt > -12 ? 1 : 2].push(X(lon), Y(89 - row * 2));
    }
  }
  g.fillStyle = text;
  [0.62, 0.34, 0.16].forEach((alpha, gi) => {
    const pts = groups[gi]; g.globalAlpha = alpha; g.beginPath();
    for (let i = 0; i < pts.length; i += 2) { g.moveTo(pts[i] + r, pts[i + 1]); g.arc(pts[i], pts[i + 1], r, 0, 2 * Math.PI); }
    g.fill();
  });

  // a line through [lat, lon] points, broken where it wraps round the map edge
  const path = pts => {
    g.beginPath();
    pts.forEach(([la, lo], i) => { const jump = i && Math.abs(lo - pts[i - 1][1]) > 180; g[i && !jump ? "lineTo" : "moveTo"](X(lo), Y(la)); });
    g.stroke();
  };
  const p = iss.pos;
  if (p) {
    const now = Date.now(), track = iss.track.filter(q => q[2] < now - 30000 || q[2] > now + 30000);
    g.lineWidth = 1; g.strokeStyle = text;
    g.globalAlpha = 0.35; g.setLineDash([]); path([...track.filter(q => q[2] < now), [p.lat, p.lon]]);
    g.strokeStyle = accent; g.globalAlpha = 0.8; g.setLineDash([3, 3]); path([[p.lat, p.lon], ...track.filter(q => q[2] > now)]);
    // footprint: everywhere the station is above the horizon (a small circle around it)
    const d = p.fp / 2 / 6371, la1 = p.lat * RAD, circle = [];
    for (let deg = 0; deg <= 360; deg += 6) {
      const th = deg * RAD, la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(th));
      const lo2 = p.lon + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2)) / RAD;
      circle.push([la2 / RAD, (lo2 + 540) % 360 - 180]);
    }
    g.setLineDash([]); g.strokeStyle = accent; g.globalAlpha = 0.45; path(circle);
  }
  const city = getCity();
  if (city) {   // you: a small cross
    const cx = X(city.lon), cy = Y(city.lat);
    g.globalAlpha = 0.9; g.strokeStyle = text; g.beginPath();
    g.moveTo(cx - 3, cy); g.lineTo(cx + 3, cy); g.moveTo(cx, cy - 3); g.lineTo(cx, cy + 3); g.stroke();
  }
  g.globalAlpha = 1;

  dot.style.display = p ? "" : "none";
  if (p) {
    const nx = X(p.lon), ny = Y(p.lat), old = parseFloat(dot.style.left);
    // glide between fixes, but jump on resize or when wrapping round the map edge
    if (resized || isNaN(old) || Math.abs(nx - old) > mw / 2) { dot.style.transition = "none"; dot.offsetWidth; }
    dot.style.left = nx + "px"; dot.style.top = ny + "px";
    if (dot.style.transition) requestAnimationFrame(() => { dot.style.transition = ""; });
    dot.classList.toggle("stale", issErr || Date.now() - p.t > 60000);
  }
}
