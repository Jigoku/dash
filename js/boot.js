"use strict";
/* ======================================================================
   boot
   ====================================================================== */
makeTile("feed", CONFIG.icons.feed, "feed"); makeTile("weather", CONFIG.icons.weather, "weather"); makeTile("links", CONFIG.icons.links, "links");
makeTile("cal", CONFIG.icons.cal, "calendar"); makeTile("notes", CONFIG.icons.notes, "notes");
makeTile("convert", CONFIG.icons.convert, "convert"); makeTile("space", CONFIG.icons.space, "space weather"); makeTile("cve", CONFIG.icons.cve, "cve");
makeTile("iss", CONFIG.icons.iss, "iss"); makeTile("sky", CONFIG.icons.sky, "sky"); makeTile("exposure", CONFIG.icons.exposure, "exposure");
TILES.feed.body.addEventListener("scroll", e => { if (e.target.offsetParent) feedTop = e.target.scrollTop; }, { passive: true });
Object.assign(RENDER, { feed: renderFeed, space: renderSpace, cve: renderCve, sky: renderSky, exposure: renderExposure,
  iss: () => { renderIss(); issTick(); } });
buildPills(); buildSwatches(); applyAccent(store.get("accent", CONFIG.accents[0][1]));
renderLinks(); renderCal(); renderNotes(); renderConvert();
if (S.tag >= CONFIG.tags.length) S.tag = 0;
// forget sizes saved for tags or layouts that are no longer in CONFIG
Object.keys(S.sizes).forEach(k => {
  const [t, name] = k.split("|"), tag = CONFIG.tags[+t];
  if (!tag || !tag.layouts.some(l => l.name === name)) delete S.sizes[k];
});
if (!TILES[S.focus]) S.focus = "feed";
applyLayout();
loadWeather();
loadSpace();
loadCve();
loadFeeds();
loadExposure();
renderSky();
renderIss(); issTick();   // draws from cache (or marks it to draw when its tag is shown), then fetches if on screen
setInterval(issTick, CONFIG.iss.everySec * 1000);
// Tick on the second, or on the minute boundary (not every 15 s, which could show a minute up to 15 s late)
if (CONFIG.clockSeconds) setInterval(tickClock, 1000);
else setTimeout(() => { tickClock(); setInterval(tickClock, 60000); }, 60000 - Date.now() % 60000 + 50);
setInterval(tickFeedAges, 120000);
// One scheduler: every minute each loader checks its own cache and only fetches once it has expired
// (separate cacheMin timers fired a moment before the cache they had just written went stale, so each
// refresh slipped a whole interval). Also catch up as soon as a background tab is shown again.
function refreshStale() {
  if (document.hidden) return;   // background tab: caught up by visibilitychange when shown
  loadWeather(true); loadSpace(false, true); loadCve(false, true); loadFeeds(false, true); loadExposure(false, true);
}
setInterval(refreshStale, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tickClock(); refreshStale(); issTick(); } });
