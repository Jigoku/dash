"use strict";
/* ---- space weather (NOAA SWPC, https://www.spaceweather.gov/) ---- */
const SWPC = "https://services.swpc.noaa.gov";
let spaceData = null, spaceLoading = false;

const swFetch = path => corsFetch(SWPC + path);

// Fetch JSON directly, falling back to the CORS proxies in CONFIG if the browser blocks it.
async function corsFetch(url, useProxy = true) {
  try { return await fetchT(url); } catch (e) { if (!useProxy) throw e; }
  for (const wrap of CONFIG.corsProxies) { try { return await fetchT(wrap(url)); } catch (_) {} }
  throw new Error("fetch failed, direct and via proxies: " + url);
}
const swFirst = async paths => { for (const p of paths) { try { return await swFetch(p); } catch (_) {} } return null; };

// SWPC serves either [header, ...rows] or [{...}, ...]; normalise to objects.
function swRows(js) {
  if (!Array.isArray(js) || !js.length) return [];
  if (!Array.isArray(js[0])) return js;
  const h = js[0]; return js.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const swNum = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
const swLast = (rows, f) => { for (let i = rows.length - 1; i >= 0; i--) { const v = f(rows[i]); if (v != null) return v; } return null; };

function swParse(scales, kp, wind, mag, xr) {
  const sc = o => o ? Object.fromEntries(["R", "S", "G"].map(k => [k, o[k] ? swNum(o[k].Scale) : null])) : null;
  const kpRows = swRows(kp).map(o => swNum(o.Kp ?? o.kp ?? o.kp_index)).filter(v => v != null);
  const xrows = Array.isArray(xr) ? xr.filter(o => !o.energy || /0\.1-0\.8/.test(o.energy)) : [];
  const wr = swRows(wind), mr = swRows(mag);
  return {
    // "0" = current, "-1" = last 24h max, "1".."3" = forecast days
    scales: scales && scales["0"] ? { now: sc(scales["0"]), max24: sc(scales["-1"]),
      fc: [1, 2, 3].map(i => scales[i] && scales[i].G ? swNum(scales[i].G.Scale) : null) } : null,
    kp: kpRows.length ? { now: kpRows[kpRows.length - 1], hist: kpRows.slice(-16) } : null,
    wind: wr.length ? { speed: swLast(wr, o => swNum(o.speed ?? o.proton_speed)), density: swLast(wr, o => swNum(o.density ?? o.proton_density)) } : null,
    mag: mr.length ? { bz: swLast(mr, o => swNum(o.bz_gsm ?? o.bz)), bt: swLast(mr, o => swNum(o.bt)) } : null,
    xray: swLast(xrows, o => swNum(o.flux ?? o.observed_flux)),
  };
}

async function loadSpace(force = false, quiet = false) {
  const cached = store.get("sw_cache", null);
  const newer = cached && (!spaceData || cached.t > spaceData.t);   // first load, or another tab refreshed it
  if (newer) spaceData = cached;
  if (!force && cached && Date.now() - cached.t < CONFIG.space.cacheMin * 60000) return quiet && !newer ? undefined : renderSpace();
  if (quiet && !attempt("space")) return newer ? renderSpace() : undefined;
  spaceLoading = true; renderSpace();
  const [scales, kp, wind, mag, xr] = await Promise.all([
    swFirst(["/products/noaa-scales.json"]),
    swFirst(["/products/noaa-planetary-k-index.json"]),
    swFirst(["/products/solar-wind/plasma-2-hour.json", "/json/rtsw/rtsw_wind_1m.json"]),
    swFirst(["/products/solar-wind/mag-2-hour.json", "/json/rtsw/rtsw_mag_1m.json"]),
    swFirst(["/json/goes/primary/xrays-6-hour.json"]),
  ]);
  spaceLoading = false;
  const p = swParse(scales, kp, wind, mag, xr);
  if (Object.values(p).every(v => v == null)) {
    if (spaceData) spaceData = { ...spaceData, stale: true };
  } else {
    const old = cached || {};   // keep last good value for any part that failed this time
    spaceData = { t: Date.now(), stale: false, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? old[k] ?? null])) };
    store.set("sw_cache", spaceData);
  }
  renderSpace();
}

function xrayClass(f) {
  if (f == null || f <= 0) return "—";
  for (const [c, b] of [["X", 1e-4], ["M", 1e-5], ["C", 1e-6], ["B", 1e-7]]) if (f >= b) return c + (f / b).toFixed(1);
  return "A" + (f / 1e-8).toFixed(1);
}
const kpText = kp => kp < 3 ? "quiet" : kp < 4 ? "unsettled" : kp < 5 ? "active" : "storm G" + Math.min(5, Math.floor(kp) - 4);

function renderSpace() {
  if (offscreen("space")) return;
  const t = TILES.space, d = spaceData;
  t.body.textContent = "";
  if (!d) {
    t.meta.textContent = "noaa swpc"; t.meta.classList.remove("alert");
    t.body.append(el("div", "dim", spaceLoading ? "loading…" : "no data (offline?)"));
    return;
  }
  t.meta.textContent = "updated " + agoLong(d.t / 1000) + (d.stale ? " · stale" : "") + (spaceLoading ? " · updating…" : "");
  t.meta.classList.toggle("alert", !!d.stale);

  const sc = el("div", "sw-scales");
  [["R", "radio"], ["S", "radiation"], ["G", "geomag"]].forEach(([k, label]) => {
    const v = d.scales ? d.scales.now[k] : null, m = d.scales && d.scales.max24 ? d.scales.max24[k] : null;
    const c = el("div", "sw-sc lv" + Math.min(5, v || 0));
    c.title = "NOAA " + label + " storm scale";
    c.append(el("div", "dim", label), el("div", "sw-big", v == null ? "—" : k + v), el("div", "dim", m == null ? "\u00a0" : "24h " + k + m));
    sc.append(c);
  });

  const kv = el("div", "kv");
  const add = (k, v, cls) => kv.append(el("span", null, k), el("span", cls, v));
  add("kp", d.kp ? d.kp.now.toFixed(2) + " · " + kpText(d.kp.now) : "—", d.kp && d.kp.now >= 5 ? "alert" : null);
  if (d.kp) add("kp 48h", d.kp.hist.map(v => "▁▂▃▄▅▆▇█"[Math.min(7, Math.round(v / 9 * 7))]).join(""), "sw-spark");
  const w = d.wind;
  add("wind", w && w.speed != null ? Math.round(w.speed) + " km/s" + (w.density != null ? " · " + w.density.toFixed(1) + " p/cm³" : "") : "—");
  const m = d.mag;
  add("bz", m && m.bz != null ? m.bz.toFixed(1) + " nT" + (m.bt != null ? " (bt " + m.bt.toFixed(1) + ")" : "") : "—", m && m.bz != null && m.bz <= -10 ? "alert" : null);
  add("x-ray", xrayClass(d.xray), d.xray != null && d.xray >= 1e-5 ? "alert" : null);
  add("g fcst", d.scales ? d.scales.fc.map(x => x == null ? "—" : "G" + x).join(" · ") : "—");

  const src = el("div", "dim sw-src");
  const a = el("a", null, "spaceweather.gov · NOAA SWPC");
  a.href = "https://www.spaceweather.gov/"; a.target = "_blank"; a.rel = "noopener";
  src.append("source: ", a);
  t.body.append(sc, kv, src);
}
