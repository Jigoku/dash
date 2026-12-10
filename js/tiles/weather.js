"use strict";
/* ---- weather ---- */
const WX = { // WMO code -> [glyph, text]
  0: ["☀", "clear"], 1: ["☀", "mostly clear"], 2: ["⛅", "part cloud"], 3: ["☁", "overcast"],
  45: ["≋", "fog"], 48: ["≋", "rime fog"], 51: ["☂", "drizzle"], 53: ["☂", "drizzle"], 55: ["☂", "heavy drizzle"],
  61: ["☂", "light rain"], 63: ["☂", "rain"], 65: ["☂", "heavy rain"], 66: ["☂", "freezing rain"], 67: ["☂", "freezing rain"],
  71: ["❄", "light snow"], 73: ["❄", "snow"], 75: ["❄", "heavy snow"], 77: ["❄", "snow grains"],
  80: ["☂", "showers"], 81: ["☂", "showers"], 82: ["☂", "violent showers"], 85: ["❄", "snow showers"], 86: ["❄", "snow showers"],
  95: ["⚡", "thunderstorm"], 96: ["⚡", "thunder + hail"], 99: ["⚡", "thunder + hail"],
};
const wx = c => WX[c] || ["?", "unknown"];
const compass = d => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(d / 45) % 8];
let weatherData = null;
let picking = false;   // true while the city picker is open (stops re-renders clobbering it)

// Saved city: { name, lat, lon } in localStorage under "wx_city"
const getCity = () => {
  const c = store.get("wx_city", null);
  return c && typeof c.lat === "number" && typeof c.lon === "number" ? c : null;
};

function setCityMeta(t, label, stale) {
  t.meta.textContent = "";
  const b = el("button", "citybtn", label);
  b.title = "click to change city";
  b.onclick = e => { e.stopPropagation(); setFocus("weather"); openCityPicker(); };
  t.meta.append(b);
  if (stale) t.meta.append(" · stale");
}

let wxShownT = 0;   // cache time of the weather on screen
// quiet (scheduler): do nothing while the cache is fresh and already shown, and retry failures at most every RETRY_MS
async function loadWeather(quiet = false) {
  const city = getCity();
  if (!city) { if (quiet) return; weatherData = null; return renderWeather(); }
  const w = CONFIG.weather, key = "wx:" + city.lat + "," + city.lon;
  const cached = store.get(key, null);
  if (cached && Date.now() - cached.t < w.cacheMin * 60000) {
    if (quiet && cached.t === wxShownT) return;
    weatherData = cached.d; weatherData.stale = false; wxShownT = cached.t; return renderWeather();
  }
  if (quiet && !attempt("weather")) return;
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + city.lat + "&longitude=" + city.lon +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=" + encodeURIComponent(w.tz || "auto") + "&wind_speed_unit=mph&forecast_days=5";
  try {
    weatherData = await fetchT(url); weatherData.stale = false;
    wxShownT = Date.now(); store.set(key, { t: wxShownT, d: weatherData });
  } catch (e) {
    weatherData = cached ? Object.assign(cached.d, { stale: true }) : null;
  }
  renderWeather();
}

// Moon phase, computed locally (mean synodic month from the 2000-01-06 new moon).
const MOON = [["🌑", "new moon"], ["🌒", "waxing crescent"], ["🌓", "first quarter"], ["🌔", "waxing gibbous"],
              ["🌕", "full moon"], ["🌖", "waning gibbous"], ["🌗", "last quarter"], ["🌘", "waning crescent"]];
function moonPhase(date = new Date()) {
  const SYN = 29.530588853, jd = date.getTime() / 86400000 + 2440587.5;
  const frac = (((jd - 2451550.1) / SYN) % 1 + 1) % 1;          // 0 = new, 0.5 = full
  const [glyph, name] = MOON[Math.floor(frac * 8 + 0.5) % 8];
  return { glyph: glyph + "\uFE0E", name, illum: Math.round((1 - Math.cos(2 * Math.PI * frac)) / 2 * 100) };
}

function renderWeather() {
  if (picking) return;
  renderSky();   // same city (and the forecast carries its UTC offset)
  const t = TILES.weather, d = weatherData, pill = $("#pill-wx"), city = getCity();
  t.body.textContent = "";
  if (!city) {
    setCityMeta(t, "set city");
    const m = el("div", "dim"); m.append("no city set · ");
    const b = el("button", "acc", "set city"); b.onclick = openCityPicker;
    m.append(b); t.body.append(m);
    if (pill) { pill.classList.remove("alert"); pill.firstChild.textContent = "☂"; pill.lastChild.textContent = "set city"; }
    return;
  }
  if (!d) {
    setCityMeta(t, city.name);
    t.body.append(el("div", "alert", "weather offline"), el("div", "dim", "will retry on next load"));
    if (pill) { pill.classList.add("alert"); pill.lastChild.textContent = "offline"; pill.firstChild.textContent = "⚠"; }
    return;
  }
  const c = d.current, [g, txt] = wx(c.weather_code);
  setCityMeta(t, city.name, d.stale);
  const now = el("div", "wx-now");
  now.append(el("span", "wx-big", g), el("span", "wx-t", Math.round(c.temperature_2m) + "°C"), el("span", "dim", txt));
  const kv = el("div", "kv");
  const rows = [
    ["feels", Math.round(c.apparent_temperature) + "°C"],
    ["wind", Math.round(c.wind_speed_10m) + " mph " + compass(c.wind_direction_10m)],
    ["humid", c.relative_humidity_2m + "%"],
    ["today", Math.round(d.daily.temperature_2m_min[0]) + "° / " + Math.round(d.daily.temperature_2m_max[0]) + "°  ·  rain " + (d.daily.precipitation_probability_max[0] ?? 0) + "%"],
  ];
  const mp = moonPhase();
  rows.push(["moon", mp.glyph + " " + mp.name + " · " + mp.illum + "%"]);
  rows.forEach(([k, v]) => kv.append(el("span", null, k), el("span", null, v)));
  const strip = el("div", "wx-grid");
  d.daily.time.forEach((day, i) => {
    const dt = new Date(day + "T12:00:00");
    const cell = el("div", "wx-day");
    cell.append(el("div", "dim", i === 0 ? "today" : dt.toLocaleDateString("en-GB", { weekday: "short" }).toLowerCase()),
      el("div", "g", wx(d.daily.weather_code[i])[0]),
      el("div", null, Math.round(d.daily.temperature_2m_max[i]) + "°"),
      el("div", "dim", Math.round(d.daily.temperature_2m_min[i]) + "°"));
    strip.append(cell);
  });
  t.body.append(now, kv, strip);
  if (pill) { pill.classList.remove("alert"); pill.firstChild.textContent = g; pill.lastChild.textContent = Math.round(c.temperature_2m) + "°C"; }
}

function closeCityPicker() { picking = false; renderWeather(); }

function openCityPicker() {
  const t = TILES.weather;
  picking = true;
  t.body.textContent = "";
  t.meta.textContent = "set city";

  const inp = el("input"); inp.id = "cityin"; inp.type = "text";
  inp.placeholder = "city name · enter to search · esc to cancel";
  inp.autocomplete = "off"; inp.spellcheck = false;
  const res = el("div", "cityres");
  const cancel = el("button", "dim", "cancel"); cancel.style.marginTop = "8px";
  cancel.onclick = closeCityPicker;

  async function search(q) {
    res.textContent = "";
    res.append(el("div", "dim", "searching…"));
    try {
      const data = await fetchT("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(q) +
        "&count=6&language=en&format=json");
      res.textContent = "";
      if (!data.results || !data.results.length) { res.append(el("div", "dim", "no matches")); return; }
      data.results.forEach(p => {
        const b = el("button", "cityopt");
        b.append(el("span", null, p.name),
          el("span", "dim", [p.admin1, p.country_code].filter(Boolean).join(", ")));
        b.onclick = () => {
          const old = getCity();   // drop the old city's cached forecast
          if (old) try { localStorage.removeItem("wx:" + old.lat + "," + old.lon); } catch (_) {}
          store.set("wx_city", { name: p.name, lat: p.latitude, lon: p.longitude });
          picking = false;
          weatherData = null;
          loadWeather();
        };
        res.append(b);
      });
    } catch (e) {
      res.textContent = "";
      res.append(el("div", "alert", "search failed (offline?)"));
    }
  }

  inp.addEventListener("keydown", e => {
    if (e.key === "Enter" && inp.value.trim()) search(inp.value.trim());
    else if (e.key === "Escape") closeCityPicker();
  });
  t.body.append(inp, res, cancel);
  inp.focus();
}
