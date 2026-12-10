"use strict";
/* ---- sky: sun & moon for the weather city, computed locally ----
   Low-precision positions from Astronomy Answers (aa.quae.nl), good to about a minute for rise and set.
   Events are found by sampling the day's altitude every 2 minutes, which also copes with polar day and night. */
const RAD = Math.PI / 180, DAY_MS = 86400000, OBL = 23.4397 * RAD;
const astroDays = ms => ms / DAY_MS - 10957.5;   // days since J2000.0 (2000-01-01 12:00 UTC)
const raOf = (l, b) => Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l));
const decOf = (l, b) => Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l));
const sidereal = (d, lon) => RAD * (280.16 + 360.9856235 * d + lon);
function sunEq(d) {
  const M = RAD * (357.5291 + 0.98560028 * d);
  const L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
  return { ra: raOf(L, 0), dec: decOf(L, 0) };
}
function moonEq(d) {
  const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.229350 * d);
  const l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F);
  return { ra: raOf(l, b), dec: decOf(l, b) };
}
// altitude and compass azimuth (degrees; azimuth 0 = north) of a body seen from lat/lon
function altAz(eq, d, lat, lon) {
  const phi = RAD * lat, H = sidereal(d, lon) - eq.ra;
  const alt = Math.asin(Math.sin(phi) * Math.sin(eq.dec) + Math.cos(phi) * Math.cos(eq.dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(eq.dec) * Math.cos(phi));
  return { alt: alt / RAD, az: (az / RAD + 180) % 360 };
}
const sunAltAz = (ms, lat, lon) => { const d = astroDays(ms); return altAz(sunEq(d), d, lat, lon); };
const moonAltAz = (ms, lat, lon) => { const d = astroDays(ms); return altAz(moonEq(d), d, lat, lon); };
// the point on Earth with the sun straight overhead (for the ISS map's day and night)
function subsolar(ms) {
  const d = astroDays(ms), eq = sunEq(d), lon = ((eq.ra - sidereal(d, 0)) / RAD) % 360;
  return { lat: eq.dec / RAD, lon: (lon + 540) % 360 - 180 };
}

const SKY_STEP = 2 * 60000;
const SUN_EVENTS = {   // altitude crossed: [name rising, name setting]
  "-18": ["astro dawn", "astro dusk"], "-12": ["nautical dawn", "nautical dusk"], "-6": ["civil dawn", "civil dusk"],
  "-0.833": ["sunrise", "sunset"], "6": ["golden hour ends", "golden hour"],
};
const SUN_LEVELS = Object.keys(SUN_EVENTS).map(Number), MOON_LEVEL = 0.125;
// altitude every SKY_STEP across one day from `start`, and every crossing of `levels`
function scanDay(fn, start, lat, lon, levels) {
  const alt = [], ev = [];
  for (let t = start; t <= start + DAY_MS; t += SKY_STEP) alt.push(fn(t, lat, lon).alt);
  for (let i = 1; i < alt.length; i++) for (const h of levels) {
    const a = alt[i - 1] - h, b = alt[i] - h;
    if ((a < 0) !== (b < 0)) ev.push({ h, up: b > a, t: start + (i - 1 + a / (a - b)) * SKY_STEP });
  }
  return { alt, ev: ev.sort((x, y) => x.t - y.t) };
}
const durText = ms => { const m = Math.round(Math.abs(ms) / 60000); return (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + "m"; };

let skyMin = -1;   // minute last drawn: tickClock redraws once a minute
function renderSky() {
  if (offscreen("sky")) return;
  const t = TILES.sky, city = getCity(), now = Date.now();
  skyMin = Math.floor(now / 60000);
  t.body.textContent = ""; t.body.classList.add("skybody");
  if (!city) {
    t.meta.textContent = "no city";
    t.body.append(el("div", "dim", "set a city in the weather tile: sunrise, sunset, twilight and the moon are worked out for it"));
    return;
  }
  const { lat, lon } = city;
  // the forecast carries the city's UTC offset; until it has loaded, use the browser's
  const off = weatherData && weatherData.utc_offset_seconds != null ? weatherData.utc_offset_seconds * 1000 : -new Date().getTimezoneOffset() * 60000;
  const day0 = Math.floor((now + off) / DAY_MS) * DAY_MS - off;
  const hm = ms => { if (ms == null) return "—"; const d = new Date(ms + off); return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()); };
  const today = scanDay(sunAltAz, day0, lat, lon, SUN_LEVELS), moon = scanDay(moonAltAz, day0, lat, lon, [MOON_LEVEL]);
  const yest = scanDay(sunAltAz, day0 - DAY_MS, lat, lon, [-0.833]), tom = scanDay(sunAltAz, day0 + DAY_MS, lat, lon, SUN_LEVELS);
  const at = (s, h, up) => (s.ev.find(e => e.h === h && e.up === up) || {}).t;
  const dayLen = s => s.alt.slice(0, -1).filter(a => a > -0.833).length * SKY_STEP;   // time above the horizon
  const sun = sunAltAz(now, lat, lon), mo = moonAltAz(now, lat, lon), mp = moonPhase();
  const maxAlt = Math.max(...today.alt), noonI = today.alt.indexOf(maxAlt);

  // chart: sun path (solid) and moon path (dashed) over the day, with the horizon in the middle
  const scale = Math.max(10, ...today.alt.map(Math.abs), ...moon.alt.map(Math.abs));
  const y = a => 50 - a / scale * 46, n = today.alt.length - 1;
  const pts = arr => arr.map((a, i) => (i * 1440 / n).toFixed(1) + "," + y(a).toFixed(1)).join(" ");
  const chart = el("div", "sky-chart"), plot = el("div", "sky-plot");
  chart.append(plot);
  plot.innerHTML = '<svg viewBox="0 0 1440 100" preserveAspectRatio="none"><line class="p-hz" x1="0" y1="50" x2="1440" y2="50"/>' +
    '<polyline class="p-moon" points="' + pts(moon.alt) + '"/><polyline class="p-sun" points="' + pts(today.alt) + '"/></svg>';
  // bar: the light at each moment (night, astronomical, nautical and civil twilight, golden hour, day)
  const band = a => a >= 6 ? "day" : a >= -0.833 ? "gold" : a >= -6 ? "civil" : a >= -12 ? "naut" : a >= -18 ? "astro" : "night";
  const stops = []; let from = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || band(today.alt[i]) !== band(today.alt[from])) {
      stops.push("var(--sky-" + band(today.alt[from]) + ") " + (from / n * 100).toFixed(2) + "% " + (i / n * 100).toFixed(2) + "%");
      from = i;
    }
  }
  const bar = el("div", "sky-bar"); bar.style.background = "linear-gradient(90deg, " + stops.join(", ") + ")";
  chart.append(bar);
  const x = ((now - day0) / DAY_MS * 100).toFixed(2) + "%";
  const line = el("div", "sky-now"); line.style.left = x;
  const sd = el("div", "sky-dot"); sd.style.left = x; sd.style.top = y(sun.alt).toFixed(1) + "%";   // y is 0-100, like the plot
  sd.title = "sun " + sun.alt.toFixed(1) + "°";
  const md = el("div", "sky-dot moon"); md.style.left = x; md.style.top = y(mo.alt).toFixed(1) + "%";
  md.title = "moon " + mo.alt.toFixed(1) + "°";
  plot.append(md, sd); chart.append(line);
  const hours = el("div", "sky-hours"); ["00", "06", "12", "18", "24"].forEach(h => hours.append(el("span", null, h)));

  const kv = el("div", "kv"), add = (k, v, cls) => { const s = el("span", cls, v); kv.append(el("span", null, k), s); return s; };
  const rise = at(today, -0.833, true), set = at(today, -0.833, false);
  add("sun", sun.alt.toFixed(1) + "° · " + Math.round(sun.az) + "° " + compass(sun.az));
  if (rise == null && set == null) add("day", maxAlt > 0 ? "sun up all day" : "sun doesn't rise today");
  else {
    const len = dayLen(today), diff = len - dayLen(yest);
    add("day", hm(rise) + " → " + hm(set) + " · " + durText(len) + (Math.abs(diff) >= 60000 ? " (" + (diff > 0 ? "+" : "−") + durText(diff) + ")" : ""));
  }
  add("noon", hm(day0 + noonI * SKY_STEP) + " · " + maxAlt.toFixed(1) + "° high");
  const gm = [rise, at(today, 6, true)], ge = [at(today, 6, false), set];
  if (maxAlt > -0.833 && maxAlt < 6) add("golden", "all day (sun stays below 6°)");
  else if (rise != null || set != null) add("golden", (gm[0] != null ? hm(gm[0]) + "–" + hm(gm[1]) + " · " : "") + (ge[1] != null ? hm(ge[0]) + "–" + hm(ge[1]) : ""));
  add("dawn", [-18, -12, -6].map(h => hm(at(today, h, true))).join(" · ")).title = "astronomical · nautical · civil";
  add("dusk", [-6, -12, -18].map(h => hm(at(today, h, false))).join(" · ")).title = "civil · nautical · astronomical";
  const mr = at(moon, MOON_LEVEL, true), ms = at(moon, MOON_LEVEL, false);
  add("moon", mp.glyph + " " + mp.illum + "% · " + (mr == null && ms == null ? (moon.alt[0] > MOON_LEVEL ? "up all day" : "not up today")
    : "rise " + hm(mr) + " · set " + hm(ms)));

  // header: the next sun event, counting down
  const next = [...today.ev, ...tom.ev].find(e => e.t > now);
  t.meta.textContent = next ? SUN_EVENTS[String(next.h)][next.up ? 0 : 1] + " in " + durText(next.t - now) : city.name;
  t.meta.title = city.name;
  t.body.append(chart, hours, kv);
}
