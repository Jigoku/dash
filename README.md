# dash

A single-file, keyboard-driven start page. No build step, no server, no extensions.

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
| `Space` | Cycle layout for the current tag (last layout, `max`, shows only the focused tile) |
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

Letters and links are set in `CONFIG.links`. Avoid `h j k l f r m` and digits there if you want to keep global keys working (`m` and `r` only clash in the feed tile).

### Other tiles

`j` / `k` scroll the focused tile. Clicking a tile focuses it.

## Command bar

Press `/` or `:`, type, then `Enter`.

- A full URL (`https://...`) or a bare domain (`example.com`) opens directly.
- `r` or `refresh` refreshes the feeds.
- Anything else goes to DuckDuckGo, so bangs work (`!yt`, `!gh`, `!aw`, ...).

## Weather city

Click the city name (or "set city") in the weather tile header, type a city, press `Enter`, and pick a result. `Esc` or "cancel" closes the picker without changing anything.

## Unit converter

The `convert` tile (`⇄`) lives on the `tools` tag (key `5`). Pick a category (temperature, length, weight, volume, speed), type a value, and choose the from and to units; the result updates as you type, and a list below shows the value in every other unit of that category. The `⇄` button swaps the units, and clicking the result copies the number.

Temperature covers °C, °F and K. Volume includes both UK and US pints, gallons and fluid ounces. Units are defined in `UNITS` in the script, so adding one is a single line. To use the tile on another tag, add `"convert"` to that tag's `tiles` and to its layout `areas`.

## Widget toggles

The icons in the middle of the top bar work like taskbar buttons, one per tile on the current tag (`☰` feed, `☁` weather, `↗` links, `▦` calendar, `✎` notes). Click one to hide or show that tile: dim means hidden, accent-shaded means shown. A tile you switch back on takes focus.

- With everything shown, the tag's preset layout is used. With something hidden, the remaining tiles are re-flowed automatically (feed gets the large left column, the rest stack beside it).
- Hidden tiles are remembered per tag.
- In the `max` layout, or a layout that only shows some tiles (like feeds > `wide`), clicking an icon brings that tile into view instead of toggling.
- Icons are set in `CONFIG.icons`.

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
| `feeds_cache` | Cached feed items (refetched after `feedCacheMin`, default 30 min) |
| `read` | Read feed items (last 1500) |
| `tag`, `layout`, `focus` | Current tag, per-tag layout, focused tile |
| `hidden` | Tiles toggled off, per tag |

Clearing site data resets all of this.
