"use strict";
/* ---- convert ---- */
// Each unit: [label, toBase, fromBase]. Base units: °C, m, kg, L, m/s.
const lin = (label, f) => [label, v => v * f, v => v / f];
const UNITS = {
  temperature: {
    c: ["°C", v => v, v => v],
    f: ["°F", v => (v - 32) * 5 / 9, v => v * 9 / 5 + 32],
    k: ["K", v => v - 273.15, v => v + 273.15],
  },
  length: { mm: lin("mm", .001), cm: lin("cm", .01), m: lin("m", 1), km: lin("km", 1000),
    in: lin("in", .0254), ft: lin("ft", .3048), yd: lin("yd", .9144), mi: lin("mi", 1609.344) },
  weight: { g: lin("g", .001), kg: lin("kg", 1), oz: lin("oz", .028349523125), lb: lin("lb", .45359237), st: lin("st", 6.35029318) },
  volume: { ml: lin("ml", .001), l: lin("l", 1),
    floz_uk: lin("fl oz (UK)", .0284130625), pt_uk: lin("pint (UK)", .56826125), gal_uk: lin("gal (UK)", 4.54609),
    floz_us: lin("fl oz (US)", .0295735295625), pt_us: lin("pint (US)", .473176473), gal_us: lin("gal (US)", 3.785411784) },
  speed: { ms: lin("m/s", 1), kmh: lin("km/h", 1 / 3.6), mph: lin("mph", .44704), kn: lin("knots", 1852 / 3600), fts: lin("ft/s", .3048) },
};
const CONV_DEFAULT = { cat: "temperature", val: "20", units: {
  temperature: ["c", "f"], length: ["mi", "km"], weight: ["lb", "kg"], volume: ["pt_uk", "ml"], speed: ["mph", "kmh"] } };
const CV = Object.assign(JSON.parse(JSON.stringify(CONV_DEFAULT)), store.get("conv", {}));
if (!UNITS[CV.cat]) CV.cat = CONV_DEFAULT.cat;

function convPair(cat) {
  const u = (CV.units && CV.units[cat]) || [], d = CONV_DEFAULT.units[cat];
  return [UNITS[cat][u[0]] ? u[0] : d[0], UNITS[cat][u[1]] ? u[1] : d[1]];
}
function fmtNum(n) {
  if (!isFinite(n)) return "—";
  if (n !== 0 && (Math.abs(n) >= 1e9 || Math.abs(n) < 1e-4)) return n.toExponential(4);
  return String(Number(n.toPrecision(7)));
}

function renderConvert() {
  const t = TILES.convert; t.body.textContent = ""; t.meta.textContent = "click result to copy";
  const wrap = el("div", "cv");

  const cats = el("div", "cvcats");
  Object.keys(UNITS).forEach(c => {
    const b = el("button", "chip" + (c === CV.cat ? " on" : ""), c);
    b.onclick = () => { CV.cat = c; store.set("conv", CV); renderConvert(); };
    cats.append(b);
  });

  const inp = el("input", "cvin"); inp.value = CV.val; inp.inputMode = "decimal";
  inp.autocomplete = "off"; inp.spellcheck = false; inp.placeholder = "value";
  const from = el("select", "cvsel"), to = el("select", "cvsel");
  const swap = el("button", "cvswap", "⇄"); swap.title = "swap units";
  const out = el("button", "cvout", "—"); out.title = "click to copy";
  const all = el("div", "kv");

  const set = UNITS[CV.cat], [f0, t0] = convPair(CV.cat);
  [from, to].forEach(s => Object.entries(set).forEach(([k, u]) => s.append(new Option(u[0], k))));
  from.value = f0; to.value = t0;

  let lastNum = "";
  function update() {
    const v = parseFloat(String(inp.value).replace(",", "."));
    all.textContent = "";
    if (!isFinite(v)) { out.textContent = "—"; lastNum = ""; return; }
    const base = set[from.value][1](v);
    lastNum = fmtNum(set[to.value][2](base));
    out.textContent = lastNum + " " + set[to.value][0];
    Object.entries(set).forEach(([k, u]) => {
      if (k !== from.value) all.append(el("span", null, u[0]), el("span", null, fmtNum(u[2](base))));
    });
  }
  function save() { CV.val = inp.value; CV.units[CV.cat] = [from.value, to.value]; store.set("conv", CV); update(); }

  inp.addEventListener("input", save);
  inp.addEventListener("focus", () => setFocus("convert"));
  from.addEventListener("change", save); to.addEventListener("change", save);
  swap.onclick = () => { const a = from.value; from.value = to.value; to.value = a; save(); };
  out.onclick = async () => {
    if (!lastNum) return;
    try { await navigator.clipboard.writeText(lastNum); t.meta.textContent = "copied"; }
    catch (_) { t.meta.textContent = "copy blocked"; }
    setTimeout(() => { t.meta.textContent = "click result to copy"; }, 1500);
  };

  const row1 = el("div", "cvrow"); row1.append(inp, from);
  const row2 = el("div", "cvrow"); row2.append(out, to);
  wrap.append(cats, row1, swap, row2, all);
  t.body.append(wrap);
  update();
}
