"use strict";
/* ---- cve: CISA KEV + NVD ---- */
// cisa.gov sends no CORS headers (and rate-limits), so a browser page can't read it directly. CISA's own
// GitHub mirror (cisagov/kev-data, synced within minutes) is served with open CORS, so try that first.
const KEV_URLS = [
  ["https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json", false],
  ["https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json", false],
  ["https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", true],   // last resort, via proxy
];
const NVD_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0";
let cveData = store.get("cve_cache", null) || { kev: null, nvd: null };
let cveLoading = false;
const cveErr = {};   // source -> last refresh failed

const nvdTs = p => Date.parse(/Z|[+-]\d\d:\d\d$/.test(p) ? p : p + "Z") / 1000;

// KEV: newest additions first (dateAdded is a date; later entries in the file are newer)
async function cveKev() {
  let list = null;
  for (const [u, proxy] of KEV_URLS) {
    try { const js = await corsFetch(u, proxy); if (js && Array.isArray(js.vulnerabilities) && js.vulnerabilities.length) { list = js.vulnerabilities; break; } } catch (_) {}
  }
  if (!list) throw new Error("KEV unavailable");
  return list.map((v, i) => ({ i, id: v.cveID, vendor: v.vendorProject, product: v.product, name: v.vulnerabilityName,
      ts: Date.parse(v.dateAdded + "T00:00:00Z") / 1000, ransom: v.knownRansomwareCampaignUse === "Known" }))
    .sort((a, b) => b.ts - a.ts || b.i - a.i).slice(0, CONFIG.cve.keep).map(({ i, ...r }) => r);
}

// NVD: everything published in the last nvdHours, newest first (the API has no sort option)
async function cveNvd() {
  const end = new Date(), start = new Date(end - CONFIG.cve.nvdHours * 3600e3), f = d => d.toISOString().replace("Z", "");
  const js = await corsFetch(NVD_URL + "?pubStartDate=" + f(start) + "&pubEndDate=" + f(end) + "&resultsPerPage=2000&noRejected");
  if (!js || !Array.isArray(js.vulnerabilities)) throw new Error("bad NVD data");
  return js.vulnerabilities.map(({ cve: c }) => {
    const m = c.metrics || {}, cv = [m.cvssMetricV40, m.cvssMetricV31, m.cvssMetricV30].find(a => a && a.length);
    const d = cv ? cv[0].cvssData : null, en = (c.descriptions || []).find(x => x.lang === "en");
    return { id: c.id, ts: nvdTs(c.published), desc: en ? en.value.slice(0, 220) : "",
      score: d ? d.baseScore : null, sev: d && d.baseSeverity ? d.baseSeverity.toLowerCase() : "" };
  }).sort((a, b) => b.ts - a.ts).slice(0, CONFIG.cve.keep);
}

async function loadCve(force = false, quiet = false) {
  const stored = store.get("cve_cache", null) || {};   // another tab may have refreshed a column
  let newer = false;
  ["kev", "nvd"].forEach(k => { if (stored[k] && (!cveData[k] || stored[k].t > cveData[k].t)) { cveData[k] = stored[k]; newer = true; } });
  const fresh = k => cveData[k] && Date.now() - cveData[k].t < CONFIG.cve.cacheMin * 60000;
  if (!force && fresh("kev") && fresh("nvd")) return quiet && !newer ? undefined : renderCve();
  if (quiet && !attempt("cve")) return newer ? renderCve() : undefined;
  cveLoading = true; renderCve();
  const job = (k, fn) => fn().then(items => { cveData[k] = { t: Date.now(), items }; cveErr[k] = false; }).catch(() => { cveErr[k] = true; });
  await Promise.all([ (force || !fresh("kev")) && job("kev", cveKev), (force || !fresh("nvd")) && job("nvd", cveNvd) ].filter(Boolean));
  cveLoading = false;
  store.set("cve_cache", cveData);
  renderCve();
}

function cveItem(kind, it) {
  const a = el("a", "cve-it"); a.href = "https://nvd.nist.gov/vuln/detail/" + it.id; a.target = "_blank"; a.rel = "noopener";
  const top = el("div", "cve-top");
  top.append(el("span", "cve-id", it.id));
  if (kind === "kev" && it.ransom) top.append(el("span", "alert", "ransomware"));
  if (kind === "nvd") top.append(el("span", "cve-sc sev-" + (it.sev || "none"), it.score != null ? it.score.toFixed(1) : "n/a"));
  top.append(el("span", "dim cve-age", ago(it.ts)));
  const text = kind === "kev" ? [it.vendor, it.product].filter(Boolean).join(" ") + " · " + (it.name || "") : it.desc;
  a.title = text; a.append(top, el("div", "cve-sub dim", text));
  return a;
}

function renderCve() {
  if (offscreen("cve")) return;
  const t = TILES.cve; t.body.textContent = ""; t.body.classList.add("cvebody");
  const wrap = el("div", "cve");
  [["kev", "CISA KEV", "known exploited"], ["nvd", "NVD", "last " + CONFIG.cve.nvdHours + "h"]].forEach(([k, title, sub]) => {
    const col = el("div", "cve-col"), head = el("div", "cve-h"), d = cveData[k];
    head.append(el("span", "acc", title), el("span", "dim", sub));
    col.append(head);
    if (!d) col.append(el("div", cveErr[k] ? "alert" : "dim", cveErr[k] ? "unavailable (blocked or offline)" : cveLoading ? "loading…" : "no data"));
    else {
      if (cveErr[k]) col.append(el("div", "alert", "refresh failed, showing last data"));
      if (!d.items.length) col.append(el("div", "dim", "nothing published in this window"));
      d.items.forEach(it => col.append(cveItem(k, it)));
    }
    wrap.append(col);
  });
  const ts = [cveData.kev, cveData.nvd].filter(Boolean).map(x => x.t);
  t.meta.textContent = ts.length ? "updated " + agoLong(Math.max(...ts) / 1000) + (cveLoading ? " · updating…" : "") : (cveLoading ? "loading…" : "cisa kev + nvd");
  t.body.append(wrap, el("div", "dim cve-note", "This product uses data from the NVD API but is not endorsed or certified by the NVD."));
}
