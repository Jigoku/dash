"use strict";
/* ======================================================================
   CONFIG - edit freely
   ====================================================================== */
const CONFIG = {
  // The weather city is chosen with "set city" in the weather tile (saved in localStorage as "wx_city").
  weather: { tz: "auto", cacheMin: 30 },
  clockSeconds: false,
  // Icons for each tile: used in the top-bar toggles and tile headers.
  icons: { feed: "☰", weather: "☁", links: "↗", cal: "▦", notes: "✎", convert: "⇄", space: "✦", cve: "⚠\uFE0E", iss: "⌖", sky: "◐", exposure: "◎" },
  space: { cacheMin: 10 },   // NOAA SWPC data, cached in localStorage
  iss: { everySec: 5 },      // ISS position refresh while its tile is on screen (wheretheiss.at allows ~1 request/s)
  // Public IP lookup (ipify) + Shodan InternetDB: re-check the IP every ipMin, the scan data every cacheMin.
  // blurIp hides the addresses until you hover them (handy when sharing your screen).
  exposure: { ipMin: 30, cacheMin: 360, blurIp: true },
  cve: { cacheMin: 30, keep: 40, nvdHours: 24 },   // CISA KEV + NVD: refresh interval, rows kept per column, NVD look-back window
  // Accent swatches shown in the top bar (5 per row, two rows). First is the default.
  accents: [
    ["orchid", "#b48ead"], ["rose",   "#d98ca8"], ["crimson", "#c0566b"], ["orange", "#d08770"], ["amber",  "#d9a441"],
    ["green",  "#7fb685"], ["teal",   "#6fb8b0"], ["ice",     "#6fa8dc"], ["violet", "#8f7fd1"], ["silver", "#aab4c0"],
  ],
  extraZones: [["nyc", "America/New_York"], ["tokyo", "Asia/Tokyo"], ["utc", "UTC"]],
  search: "https://duckduckgo.com/?q=",
  feedCacheMin: 30, // cache feeds in localStorage; new tabs won't refetch until expired
  feedLimit: 120,
  perFeed: 40,
  feeds: [
    { id: "arch",     name: "archnews", url: "https://archlinux.org/feeds/news/" },
    { id: "lwn",      name: "lwn", url: "https://lwn.net/headlines/rss" },
    { id: "cysec",    name: "cybersecuritynews", url: "https://cybersecuritynews.com/feed/" },
    { id: "register", name: "theregister",     url: "https://www.theregister.com/headlines.atom" },
    { id: "hn",       name: "hackernews",           url: "https://news.ycombinator.com/rss" },
    { id: "slashdot", name: "slashdot",     url: "https://rss.slashdot.org/Slashdot/slashdotMain" },
    { id: "bleeping", name: "bleepingcomputer",     url: "https://www.bleepingcomputer.com/feed/" },
    { id: "arstech",  name: "arstechnica", url: "https://feeds.arstechnica.com/arstechnica/index" },
    { id: "phoronix", name: "phoronix", url: "https://www.phoronix.com/rss.php" },
    { id: "dw",       name: "distrowatch", url: "https://distrowatch.com/news/dw.xml" },
    { id: "techradar", name: "techradar", url: "https://www.techradar.com/uk/feeds/tag/computing" },
  ],
  // Tried in order when a site blocks cross-origin requests (feeds, space weather, CVE data).
  corsProxies: [
    url => "https://api.allorigins.win/raw?url=" + encodeURIComponent(url),
    url => "https://corsproxy.io/?url=" + encodeURIComponent(url),
    url => "https://corsproxy.net/?url=" + encodeURIComponent(url),
  ],
  // Single-key shortcuts only fire while the links tile is focused.
  // Avoid keys that are global: h j k l (and H J K L), digits, space [ ] = / : ?
  // Other lowercase letters are free, including f m r (those only act in the feed tile).
  links: [
    ["linux", [
      ["a", "archwiki",   "https://wiki.archlinux.org/"],
      ["u", "aur",        "https://aur.archlinux.org/"],
      ["e", "endeavouros","https://endeavouros.com/"],
      ["n", "kernel.org", "https://www.kernel.org/"],
    ]],
    ["sec", [
      ["b", "bleeping",   "https://www.bleepingcomputer.com/"],
      ["c", "cve search", "https://www.cve.org/"],
      ["o", "osv",        "https://osv.dev/"],
    ]],
    ["web", [
      ["g", "github",     "https://github.com/"],
      ["w", "bitwarden",  "https://vault.bitwarden.com/"],
      ["m", "bbc news",   "https://www.bbc.co.uk/news"],
      ["y", "youtube",    "https://www.youtube.com/"],
    ]],
  ],
  /* Tags. Each has a name, the tiles it shows, and layout presets cycled with Space.
     areas = CSS grid-template-areas rows; cols/rows = grid track sizes.
     Or give a layout just a kind ("tile", "fair" or "spiral") and it is generated for however
     many widgets are showing. Presets with areas fall back to a generated layout when widgets
     are hidden or added.
     feedCols: split the feed into 2 columns. Layout named "max" shows only the focused tile;
     "stack" shows it on the left (about 3/4 of the width) and the others as title bars down the right.
     Add a layout: copy one, rename, change areas to use tile ids: feed weather links cal notes */
  tags: [
    { name: "home", tiles: ["feed", "weather", "links", "cal", "notes"], layouts: [
      { name: "tile",   kind: "tile" },     // generated for whatever is showing
      { name: "fair",   kind: "fair" },
      { name: "spiral", kind: "spiral" },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "feeds", tiles: ["feed", "weather"], layouts: [
      { name: "cols", cols: "1fr 22ch", rows: "1fr", areas: ["feed weather"], feedCols: true },
      { name: "wide", cols: "1fr", rows: "1fr", areas: ["feed"], feedCols: true, only: ["feed"] },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "links", tiles: ["links", "cal", "weather"], layouts: [
      { name: "tile", cols: "1.6fr 1fr", rows: "1.3fr 1fr", areas: ["links cal", "links weather"] },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "notes", tiles: ["notes", "links"], layouts: [
      { name: "tile", cols: "2fr 1fr", rows: "1fr", areas: ["notes links"] },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "tools", tiles: ["convert", "space", "notes"], layouts: [
      { name: "tile", cols: "1fr 1.2fr 1fr", rows: "1fr", areas: ["convert space notes"] },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "sec", tiles: ["cve", "feed", "exposure"], layouts: [
      { name: "tile", cols: "1.5fr 1fr", rows: "1.5fr 1fr", areas: ["cve feed", "cve exposure"] },
      { name: "wide", cols: "1fr", rows: "1fr", areas: ["cve"], only: ["cve"] },
      { name: "stack" },
      { name: "max" },
    ]},
    { name: "space", tiles: ["iss", "sky", "space"], layouts: [
      { name: "tile", cols: "1.7fr 1fr", rows: "1fr 1fr", areas: ["iss sky", "iss space"] },
      { name: "stack" },
      { name: "max" },
    ]},
  ],
};
