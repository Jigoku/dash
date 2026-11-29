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

## Persistence

Stored in the browser's localStorage, so it survives new tabs and restarts:

| Key | What |
|---|---|
| `notes` | Scratchpad text |
| `wx_city` | Weather city (name, lat, lon) |
| `feeds_cache` | Cached feed items (refetched after `feedCacheMin`, default 30 min) |
| `read` | Read feed items (last 1500) |
| `tag`, `layout`, `focus` | Current tag, per-tag layout, focused tile |

Clearing site data resets all of this.
