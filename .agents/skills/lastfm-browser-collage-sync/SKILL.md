---
name: lastfm-browser-collage-sync
description: >-
  Collects top albums or songs directly from a user's Last.fm library pages in the
  Antigravity browser (working around the Last.fm Pro API restriction) and loads
  them into the LastFM MyCharts Collage Generator Import Mode. Activate whenever
  the user asks to sync, collect, or update their album/song collage from Last.fm
  via the browser.
---

# Last.fm Browser Collage Sync

Use this workflow whenever the user wants you to collect their top albums or songs directly from Last.fm in the browser and load them into the **LastFM MyCharts** Collage Generator (`Manual / Import` mode).

## 1. Safety & Auth Rules
- **Never bypass anti-bot gates:** If Last.fm shows a `"Client Challenge"`, CAPTCHA, or login screen, **stop immediately** and ask the user to log in / complete the check in the visible browser pane. Once they confirm, resume the **same** `browser` subagent via `send_message`.
- **Browser model:** Always pass `Model: "flash"` when invoking the `browser` subagent unless the user requests another model.

## 2. Target Last.fm Library URLs
Default username is `Sebastiangentner` (or check `localStorage.getItem('lastfm_username')` / user prompt).

- **Albums:** `https://www.last.fm/user/<USERNAME>/library/albums?date_preset=<PRESET>&page=1`
- **Songs / Tracks:** `https://www.last.fm/user/<USERNAME>/library/tracks?date_preset=<PRESET>&page=1`

### `date_preset` Mapping
| Collage Period | `date_preset` |
|---|---|
| 7 Days / 7 Tage | `LAST_7_DAYS` |
| 1 Month / 1 Monat | `LAST_30_DAYS` |
| 3 Months / 3 Monate | `LAST_90_DAYS` |
| 6 Months / 6 Monate | `LAST_180_DAYS` |
| 12 Months / 12 Months | `LAST_365_DAYS` |
| Overall / Gesamt | `ALL` |

> **Pagination:** Page 1 shows up to 50 items. For `5×5` (25 slots) or when many duplicate editions exist (`[Explicit]`, umlauts), also fetch `&page=2` if fewer than ~40 items are collected.

## 3. DOM Extraction Logic (for the `browser` subagent)
On each loaded Last.fm library page (`tr.chartlist-row` present), extract items with:

```javascript
[...document.querySelectorAll('tr.chartlist-row')].map(r => {
  const name = r.querySelector('.chartlist-name a')?.textContent?.trim() || '';
  const artist = r.querySelector('.chartlist-artist a')?.textContent?.trim() || '';
  const playcount = parseInt((r.querySelector('.chartlist-count-bar-value')?.textContent || '0').replace(/[^0-9]/g, ''), 10) || 1;
  let image = r.querySelector('.chartlist-image img')?.getAttribute('src') || '';
  if (image.includes('lastfm.freetls.fastly.net/i/u/')) {
    image = image.replace(/\/i\/u\/[^/]+\//, '/i/u/ar0/');
  }
  return { name, artist, playcount, image };
}).filter(x => x.name && x.artist);
```

## 4. Load into LastFM MyCharts Import Mode
1. Open the app in the browser:
   - Local dev: start `npm run dev -- --host --port 5173` (daemon) if not running, and open `http://localhost:5173/`.
   - Or live site: `https://sebigentner.github.io/lastfm-mycharts/`.
2. In `CollageSection`:
   - Switch source to **Manual / Import** (`Import / Manuell`).
   - Select **Albums** (`Alben`) or **Songs / Tracks** to match the extracted data.
   - Select the desired grid size (e.g. `3 × 3`, `4 × 4`, `5 × 5`) and keep **Smart Merge Duplicates** (`Duplikate zusammenfassen`) enabled so `[Explicit]` and umlaut variants merge automatically.
   - Paste the JSON array into the import `<textarea>` and click **Generate Collage** (`Collage erstellen`).
   - Every manual import is automatically saved into the **Import Vault** (`Import Vault` tab / `lastfm_import_vault`). If the sync targets a specific preset (e.g. `Last 365 days`, `Last 30 days`), rename or tag the new Vault entry with that period if needed so it is easy to find later.
3. **Sync Vault to Repo & Push (so GitHub Pages stays updated):**
   - Also update `src/data/vaultSeed.json` with the latest `VaultEntry` (matching `{ id, name, contentType, periodLabel, createdAt, items }` — can be exported via **Export JSON** on the Vault card or written directly from the extracted items).
   - Run `npx tsc --noEmit && npm run build`, then commit `src/data/vaultSeed.json` and push to `origin main` (after confirming push authorization if required).
4. Verify the rendered collage, item count, and that the snapshot is stored in the **Import Vault**, then report back to the user.
