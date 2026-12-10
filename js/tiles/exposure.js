"use strict";
/* ---- exposure: what the internet can see of your connection ----
   Your public IPv4 / IPv6 (api.ipify.org) looked up in Shodan InternetDB (free, no key): open ports,
   reverse-DNS names, tags and known CVEs from Shodan's own scans, which can be days or weeks old.
   Only your own addresses are sent, to services that see them anyway when you connect. */
let expo = store.get("expo_cache", null) || { v4: null, v6: null, ipT: 0, hosts: {}, changed: null };
let expoErr = false, expoBusy = false;

async function internetDb(ip) {
  try {
    const d = await fetchT("https://internetdb.shodan.io/" + encodeURIComponent(ip), 8000);
    return { ports: d.ports || [], vulns: d.vulns || [], hostnames: d.hostnames || [], tags: d.tags || [], cpes: d.cpes || [] };
  } catch (e) {
    if (e.message === "HTTP 404") return { ports: [], vulns: [], hostnames: [], tags: [], cpes: [] };   // nothing known about it
    throw e;
  }
}

async function loadExposure(force = false, quiet = false) {
  const c = CONFIG.exposure, now = Date.now();
  const dbStale = ip => !expo.hosts[ip] || now - expo.hosts[ip].t > c.cacheMin * 60000;
  if (!force && now - expo.ipT < c.ipMin * 60000 && ![expo.v4, expo.v6].filter(Boolean).some(dbStale)) return quiet ? undefined : renderExposure();
  if (expoBusy || (quiet && !attempt("exposure"))) return;
  expoBusy = true; renderExposure();
  const getIp = async u => { try { return (await fetchT(u, 6000)).ip || null; } catch (_) { return null; } };
  const [v4, v6] = await Promise.all([getIp("https://api.ipify.org?format=json"), getIp("https://api6.ipify.org?format=json")]);
  if (!v4 && !v6) expoErr = true;
  else {
    expoErr = false;
    if (expo.ipT && (v4 !== expo.v4 || (v6 && v6 !== expo.v6))) expo.changed = { t: now, from: [expo.v4, expo.v6].filter(Boolean) };
    expo.v4 = v4; expo.v6 = v6; expo.ipT = now;
    for (const ip of [v4, v6].filter(Boolean)) {
      if (!force && !dbStale(ip)) continue;
      try {
        const prev = expo.hosts[ip], d = await internetDb(ip);
        d.t = now; d.fresh = prev ? d.ports.filter(x => !prev.ports.includes(x)) : [];   // ports not open at the last check
        expo.hosts[ip] = d;
      } catch (_) { if (expo.hosts[ip]) expo.hosts[ip].err = true; }
    }
    // forget addresses that are no longer ours
    Object.keys(expo.hosts).forEach(ip => { if (ip !== v4 && ip !== v6) delete expo.hosts[ip]; });
    store.set("expo_cache", expo);
  }
  expoBusy = false;
  renderExposure();
}

function renderExposure() {
  if (offscreen("exposure")) return;
  const t = TILES.exposure; t.body.textContent = ""; t.body.classList.add("exbody");
  const ips = [["ipv4", expo.v4], ["ipv6", expo.v6]];
  if (!expo.v4 && !expo.v6) {
    t.meta.textContent = expoBusy ? "checking…" : "offline";
    t.body.append(el("div", expoBusy ? "dim" : "alert", expoBusy ? "looking up your public address…" : "can't reach api.ipify.org (offline?)"));
    return;
  }
  let open = 0, flagged = false;
  ips.forEach(([label, ip]) => {
    const box = el("div", "linkcat"); box.append(el("h4", null, "─ " + label));
    const kv = el("div", "kv"), add = (k, v, cls) => { const s = el("span", cls); s.append(v); kv.append(el("span", null, k), s); return s; };
    if (!ip) { add("addr", label === "ipv6" ? "none (no IPv6 on this connection)" : "none", "dim"); box.append(kv); t.body.append(box); return; }
    const ipEl = el("span", "ex-ip" + (CONFIG.exposure.blurIp ? " blur" : ""), ip);
    ipEl.title = "click to copy";
    ipEl.onclick = () => navigator.clipboard && navigator.clipboard.writeText(ip).then(() => { t.meta.textContent = "copied"; }, () => {});
    add("addr", ipEl);
    const h = expo.hosts[ip];
    if (!h) add("scan", expoBusy ? "checking…" : "not checked yet", "dim");
    else {
      if (h.hostnames.length) add("rdns", h.hostnames.slice(0, 3).join(", "));
      const ports = el("span");
      if (!h.ports.length) ports.append(el("span", "ex-ok", "none seen ✓"));
      h.ports.forEach((port, i) => { if (i) ports.append(" · "); ports.append(el("span", h.fresh.includes(port) ? "ex-new" : null, String(port))); });
      if (h.fresh.length) { ports.append(el("span", "alert", "  new since last check")); flagged = true; }
      add("ports", ports); open += h.ports.length;
      if (h.vulns.length) {
        const v = el("span");
        h.vulns.slice(0, 6).forEach((id, i) => {
          if (i) v.append(" ");
          const a = el("a", "alert", id); a.href = "https://nvd.nist.gov/vuln/detail/" + encodeURIComponent(id); a.target = "_blank"; a.rel = "noopener"; v.append(a);
        });
        if (h.vulns.length > 6) v.append(el("span", "dim", " +" + (h.vulns.length - 6) + " more"));
        add("cves", v); flagged = true;
      }
      if (h.tags.length) add("tags", h.tags.join(", "));
      if (h.cpes.length) add("seen", h.cpes.slice(0, 4).map(x => x.replace(/^cpe:\/a?:?/, "")).join(", "), "dim");
      const src = el("a", null, "internetdb"); src.href = "https://internetdb.shodan.io/" + encodeURIComponent(ip); src.target = "_blank"; src.rel = "noopener";
      const when = el("span", "dim"); when.append("checked " + agoLong(h.t / 1000) + (h.err ? " · refresh failed" : "") + " · ", src);
      add("", when);
    }
    box.append(kv); t.body.append(box);
  });
  if (expo.changed && Date.now() - expo.changed.t < 86400000) {
    t.body.append(el("div", "alert", "your address changed " + agoLong(expo.changed.t / 1000)));
  }
  t.meta.textContent = (expoBusy ? "checking… · " : "") + (open ? open + " open port" + (open > 1 ? "s" : "") : "nothing open") + (expoErr ? " · offline" : "");
  t.meta.classList.toggle("alert", flagged || expoErr);
}
