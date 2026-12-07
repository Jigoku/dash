# dash

A single-file, keyboard-driven start page. No build step, no server, no extensions.

Try it here: https://jigoku.github.io/dash/

## Setup

Open `index.html` directly, or set it as your Firefox homepage:

Settings > Home > Homepage and new windows > Custom URLs > `file:///home/YOU/devel/dash/index.html`

Everything is configured in the `CONFIG` object in the script block of `index.html`.

## Keybinds

Keys are ignored while typing in a text box. `Esc` leaves the box.

### Global

| Key | Action |
|---|---|
| `h` `j` `k` `l` / arrows | Move focus between tiles (`j`/`k` scroll or select, see below) |
| `1`-`9` | Switch tag (workspace) |
| `Space` | Cycle layout for the current tag (the last two are `stack`, the focused tile big with the others as title bars, and `max`, only the focused tile) |
| `]` / `[` | Move the focused widget to the next / previous slot (swaps with its neighbour in the list) |
| drag a title bar | Drop on another tile to swap the two (`Esc` cancels) |
| `H` / `L` (`Shift`+`←` / `→`) | Resize: move the focused tile's vertical edge left / right |
| `K` / `J` (`Shift`+`↑` / `↓`) | Resize: move the focused tile's horizontal edge up / down |
| `=` | Reset tile sizes for the current layout |
| `/` or `:` | Focus the command bar |
| `?` | Toggle the help panel |
| `Esc` | Close help / leave a text box |

### Feed tile

| Key | Action |
|---|---|
| `j` / `k` | Select next / previous item |
| `Enter` | Open selected item (`Shift+Enter` or `Ctrl+Enter`: new tab) |
| `f` | Cycle source filter |
| `m` | Toggle read / unread |
| `r` | Force refresh feeds |

### Links tile

With the links tile focused, press a link's letter to open it:

| Group | Keys |
|---|---|
| linux | `a` archwiki, `u` aur, `e` endeavouros, `n` kernel.org |
| sec | `b` bleeping, `c` cve search, `o` osv |
| web | `g` github, `w` bitwarden, `m` bbc news, `y` youtube |

Letters and links are set in `CONFIG.links`. Avoid the global keys there: `h j k l` (and `H J K L`, used for resizing), digits, `Space`, `[ ] = / : ?`. Any other lowercase letter works, including `f m r`, which only act in the feed tile.

### Other tiles

`j` / `k` scroll the focused tile. Clicking a tile focuses it.

## Command bar

Press `/` or `:`, type, then `Enter`.

- A full URL (`https://...`) or a bare domain (`example.com`, `example.com:8443/path`) opens directly over https.
- `localhost` or an IPv4 address (`localhost:3000`, `192.168.1.1/admin`) opens over http.
- `r` or `refresh` refreshes the feeds.
- Anything else goes to DuckDuckGo, so bangs work (`!yt`, `!gh`, `!aw`, ...).

## Weather city

Click the city name (or "set city") in the weather tile header, or the weather pill in the top bar, type a city, press `Enter`, and pick a result. The top-bar pill works from any tag: it switches to a tag with the weather tile (or shows the tile) and opens the picker there. `Esc` or "cancel" closes the picker without changing anything.

## Layouts

`Space` cycles the layouts of the current tag. The home tag has three tiling layouts, generated for however many widgets are showing (so they keep working when you hide or add widgets):

- **tile**: the feed (or first widget) as a large master on the left, the others stacked on the right. With more than three others, the stack becomes two columns.
- **fair**: an even grid, as square as possible.
- **spiral**: a fibonacci spiral. The master takes the left half, the next widget the top of the right half, then right, bottom, and so on, turning clockwise inwards.

Every tag ends with two layouts built around the focused widget:

- **stack**: the focused widget fills the left, about three quarters of the width and the full height. The tag's other widgets are just their title bars, stacked top to bottom on the right. Click a bar (or press `h`/`j`/`k`/`l`, `[`/`]`) to bring that widget to the left; the one it replaces drops back into the bars. Collapsed widgets don't redraw until they're opened.
- **max**: only the focused widget.

Other tags have their own hand-tuned layouts; those apply as written while the tag shows exactly its own widgets, and fall back to a generated `tile` (or `fair` / `spiral` by layout name) otherwise. In `CONFIG.tags`, a layout can be written as just `{ name: "...", kind: "tile" | "fair" | "spiral" }`.

## Moving widgets

The widgets on a tag form a list, with the layout's slots ordered clockwise from the left edge. Press `]` to push the focused widget forward, swapping places with the next widget in the list, and `[` to push it back, swapping with the previous one. The `◂` / `▸` buttons in the top bar (next to the layout button) do the same. The widget keeps focus as it moves, so repeated presses walk it through every slot, including the big one. At either end of the list it wraps round.

With the mouse, drag a tile by its title bar and drop it on another tile: the two swap places. While dragging, the tile you picked up fades, the drop target gets a dashed outline, and a label follows the pointer. `Esc` cancels. A plain click on a title bar just focuses the tile, and buttons in it (like the weather city) work as before. Dragging is off in the `stack` and `max` layouts.

- The arrangement is remembered per tag, and kept when you change layout. Hiding a widget drops it out of the list and showing it again puts it last.
- In the `max` and `stack` layouts, where one widget is big, the same keys step focus through the widgets one at a time (in `stack`, `h`/`j`/`k`/`l` do too).

## Resizing tiles

Drag the gap between two tiles to resize them (the cursor changes over a gap). From the keyboard, `Shift`+`h`/`l` (or `Shift`+`←`/`→`) moves the focused tile's vertical edge left / right and `Shift`+`k`/`j` (or `Shift`+`↑`/`↓`) moves its horizontal edge up / down, by 4% of the grid each press. The edge that moves is the right (bottom) one, or the left (top) one when the tile already touches the right (bottom) of the grid. No tile shrinks below 80px.

- Sizes are saved as proportions, so they follow the browser window, and are remembered per tag, layout and arrangement: moving widgets with `[` / `]`, or hiding / adding one, gives a fresh set of sizes, and going back restores the old one.
- `=` or double-clicking a gap resets the sizes for what's on screen. The `stack` and `max` layouts can't be resized.
- The 60 most recently resized arrangements are kept; sizes for tags or layouts removed from `CONFIG` are forgotten.

## Settings

The `⚙` button in the bottom right, next to the accent swatches, opens a dialog over a dimmed page. Close it with `Esc` or by clicking the dimmed area; shortcuts are ignored while it's open.

- **Reset to defaults** asks for confirmation, then clears layout, tag, hidden and added tiles, tile sizes, accent colour, weather city, converter settings, read items, cached feeds and the wallpaper, and reloads. Notes are kept unless you tick "also delete notes".
- **Wallpaper** shows the current image (with a link to its wallhaven page), a **new wallpaper** button, and **turn off / turn on**.
- **About** shows the author, a link to https://github.com/Jigoku/dash, and the CC0 1.0 badge (loaded from Wikimedia, so it needs a network connection to display).

## CVE widget

The `cve` tile (`⚠`) lives on the `sec` tag (key `6`, next to the feed) and has two columns:

- **CISA KEV**: the newest additions to CISA's Known Exploited Vulnerabilities catalog, with vendor, product and name, and a "ransomware" flag where CISA lists known ransomware use.
- **NVD**: CVEs published to the National Vulnerability Database in the last 24 hours (`CONFIG.cve.nvdHours`), newest first, with the CVSS score (v4.0, 3.1 or 3.0, whichever is available) coloured by severity. Brand-new CVEs often show `n/a` until NVD has scored them.

Each row links to the NVD page for that CVE. `j` / `k` scroll both columns while the tile is focused. Data is cached in localStorage for `CONFIG.cve.cacheMin` minutes (default 30), and each column keeps its last data if a refresh fails. NVD is fetched directly, falling back to the CORS proxies in `CONFIG.corsProxies`. cisa.gov doesn't allow cross-origin browser requests, so the KEV column reads CISA's official GitHub mirror (`cisagov/kev-data`, updated within minutes of the catalog) and only tries cisa.gov through a proxy as a last resort. If a source can't be reached, its column shows "unavailable". No API key is used (the public NVD limit is 5 requests per 30 seconds, far above what this needs), and a key shouldn't be put in a public page.

This product uses data from the NVD API but is not endorsed or certified by the NVD (shown in the tile, as NVD asks).

## Exposure

The `exposure` tile (`◎`) on the `sec` tag (under the feed) shows what the internet can see of your connection. It looks up your public IPv4 and IPv6 addresses (api.ipify.org) and checks each in Shodan InternetDB (internetdb.shodan.io, free, no key):

- **ports** Shodan found open, or "none seen ✓". A port that wasn't open at the previous check is boxed and marked "new since last check", and the header turns the alert colour.
- **cves** Shodan associates with the services it saw (linked to NVD), plus reverse-DNS names, tags (such as `self-signed`) and detected software.
- A note when your address has changed in the last day.

Shodan's data comes from its own scans and can be days or weeks old, so treat it as "what a scanner saw", not a live port scan. The address is re-checked every `CONFIG.exposure.ipMin` minutes (default 30) and the scan data every `cacheMin` (default 6 hours). Addresses are blurred until you hover them (`blurIp`), which helps when sharing your screen; click one to copy it. Only your own addresses are sent, to services that see them anyway when you connect.

## Space weather

The `space` tile (`✦`) shows live data from NOAA's Space Weather Prediction Center (https://www.spaceweather.gov/): the NOAA R/S/G scales now with the 24 hour maximum, the planetary Kp index with a 48 hour sparkline, solar wind speed and density, the interplanetary magnetic field Bz, the current GOES X-ray flare class, and the 3 day geomagnetic (G) forecast. Values turn the alert colour for Kp 5 or more, Bz at or below -10 nT, M-class flares or stronger, and scale 3 or more.

Data comes from `services.swpc.noaa.gov` and is cached in localStorage for `CONFIG.space.cacheMin` minutes (default 10). If a part fails to load, the last good value is kept; if everything fails, the tile is marked stale. It lives on the `tools` tag and can be opened on any tag from the top-bar `✦` icon.

## ISS tracker

The `iss` tile (`⌖`) on the `space` tag (key `7`) shows where the International Space Station is, from api.wheretheiss.at (no key), every `CONFIG.iss.everySec` seconds (default 5) while the tile is on screen and the tab is visible:

- A dotted world map (land from Natural Earth, built into the page) lit where it's day and dimmed where it's night, worked out from the sun's position.
- The station, gliding between fixes, with its ground track: solid for the last 50 minutes, dashed for the next 45 (refreshed every 10 minutes).
- A ring showing everywhere the station is above the horizon, and a cross at your weather city.
- Latitude and longitude, the country it's over (or open sea), altitude and speed, whether it's in sunlight or Earth's shadow, and its distance from your city ("above your horizon" when you're inside the ring).

The last position is cached, so the map appears straight away; if the API can't be reached, the dot greys out and the header shows the age of the last fix.

## Sky

The `sky` tile (`◐`) on the `space` tag works out the sun and moon for your weather city in the page, with no network requests (low-precision formulas from aa.quae.nl, good to about a minute):

- A chart of the day: the sun's path (solid) and moon's path (dashed) against the horizon, with dots for where they are now, and a bar coloured by the light: night, astronomical, nautical and civil twilight, golden hour, and day.
- Sunrise and sunset with the day length and how it changed since yesterday, solar noon and how high the sun gets, golden hours, dawn and dusk twilight times, and moonrise, moonset and phase.
- The header counts down to the next event (for example "sunset in 1h 12m").

Times are in the city's own time zone (taken from the weather forecast). Polar day and night are handled ("sun up all day", "sun doesn't rise today"). It redraws every minute.

## Unit converter

The `convert` tile (`⇄`) lives on the `tools` tag (key `5`). Pick a category (temperature, length, weight, volume, speed), type a value, and choose the from and to units; the result updates as you type, and a list below shows the value in every other unit of that category. The `⇄` button swaps the units, and clicking the result copies the number.

Temperature covers °C, °F and K. Volume includes both UK and US pints, gallons and fluid ounces. Units are defined in `UNITS` in the script, so adding one is a single line. To open it on another tag, click its `⇄` icon in the top bar.

## Widget toggles

The icons in the middle of the top bar work like taskbar buttons, one per tile, on every tag (`☰` feed, `☁` weather, `↗` links, `▦` calendar, `✎` notes, `⇄` convert). Click one to hide or show that tile on the current tag: dim means hidden, accent-shaded means shown. A tile you switch on takes focus. This also lets you open any tile in any workspace, for example the converter on the home tag.

- With exactly the tag's own tiles shown, its preset layout is used. If you hide some or add others, the visible tiles are re-flowed automatically (feed gets the large left column, the rest stack beside it).
- Hidden and added tiles are remembered per tag.
- In the `max` layout, or a layout that only shows some tiles (like feeds > `wide`), clicking an icon brings that tile into view instead of toggling.
- Icons are set in `CONFIG.icons`.

## Wallpaper

The background is a random wallpaper from [wallhaven.cc](https://wallhaven.cc), blurred and dimmed, and the bars and tiles are dark and see-through over it. Chips, inputs and selected rows use a light tint rather than a solid colour, so they read on any image. Set it up in `CONFIG.wallpaper`:

- `q`: search terms (default `"space"`; `""` for anything), such as `"nature"` or `"#minimalism"`. Changing the search (or categories, size, ratios) drops the images queued from the old one.
- `categories`: general / anime / people as 1/0 flags (default `"100"`, general only). Only SFW images are used.
- `atleast`, `ratios`: minimum resolution and aspect (default `1920x1080`, `landscape`).
- `everyMin`: pick a new one after this many minutes (default 60; `0` changes it only when you ask, in settings).
- `dim`: how much the theme background darkens it, 0 to 1 (default 0.35).
- `blur`: how much it's blurred, in px (default 10; `0` for a sharp image).
- `on: false` turns it off for good; the settings button turns it off in this browser only.

One search returns 24 random images, which are queued and used one at a time, so the API is called rarely. The wallhaven API sends no CORS headers, so the search goes through `CONFIG.corsProxies`; the image itself loads straight from wallhaven and fades in once it has fully loaded. With no network (or it turned off) you get the plain theme background, and the glass still works.

## Accent colour

The two rows of small coloured tiles in the bottom right, in their own box beside the command bar, set the accent colour. Click one to switch; the active tile is outlined. Hover for its name. Colours are listed in `CONFIG.accents` (5 per row), and the first one is the default.

## Persistence

Stored in the browser's localStorage, so it survives new tabs and restarts:

| Key | What |
|---|---|
| `notes` | Scratchpad text |
| `wx_city` | Weather city (name, lat, lon) |
| `accent` | Chosen accent colour |
| `conv` | Converter category, value and chosen units |
| `sw_cache` | Cached space weather data |
| `cve_cache` | Cached CISA KEV and NVD rows |
| `iss_cache` | Last ISS position, ground track and country |
| `expo_cache` | Your public addresses and their InternetDB results |
| `feeds_cache` | Cached feed items (refetched after `feedCacheMin`, default 30 min) |
| `read` | Read feed items (last 1500) |
| `tag`, `layout`, `focus` | Current tag, per-tag layout, focused tile |
| `hidden` | Tiles toggled off, per tag |
| `added` | Extra tiles switched on from other tags, per tag |
| `order` | Widget arrangement (list of tiles), per tag |
| `sizes` | Resized column / row sizes, per tag, layout and arrangement |
| `wall`, `wall_queue`, `wall_off`, `wall_search` | Current wallpaper, the next ones from the last search, whether it's turned off, and which search they came from |

Clearing site data resets all of this.
