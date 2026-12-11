import { CollageItem } from './collageGenerator';
import { LastFmImage } from '../types/lastfm';

export const LASTFM_EXTRACTOR_SNIPPET = `(() => {
  const rows = [...document.querySelectorAll('tr.chartlist-row')];
  const items = rows.map(r => {
    const nameEl = r.querySelector('.chartlist-name a');
    const artistEl = r.querySelector('.chartlist-artist a');
    const countEl = r.querySelector('.chartlist-count-bar-value');
    const imgEl = r.querySelector('.chartlist-image img');
    const name = nameEl?.textContent?.trim() || '';
    const artist = artistEl?.textContent?.trim() || '';
    const playcount = parseInt((countEl?.textContent || '0').replace(/[^0-9]/g, ''), 10) || 1;
    let image = imgEl?.getAttribute('src') || '';
    if (image.includes('lastfm.freetls.fastly.net/i/u/')) {
      image = image.replace(/\\/i\\/u\\/[^/]+\\//, '/i/u/300x300/');
    }
    return { name, artist, playcount, image };
  }).filter(x => x.name && x.artist);
  const json = JSON.stringify(items, null, 2);
  if (typeof copy === 'function') { copy(json); }
  else if (navigator.clipboard) { navigator.clipboard.writeText(json); }
  console.log('Copied ' + items.length + ' items to clipboard!', items);
  return items.length + ' items copied';
})();`;

function toImageArray(imageUrl?: string | LastFmImage[]): LastFmImage[] {
  if (!imageUrl) return [];
  if (Array.isArray(imageUrl)) return imageUrl;
  const trimmed = imageUrl.trim();
  if (!trimmed) return [];
  return [{ size: 'extralarge', '#text': trimmed }];
}

function normalizeParsedObject(obj: any, index: number): CollageItem | null {
  if (!obj || typeof obj !== 'object') return null;
  const name = String(obj.name || obj.title || obj.album || obj.track || '').trim();
  const artistName =
    typeof obj.artist === 'string'
      ? obj.artist.trim()
      : String(obj.artist?.name || obj.artist?.['#text'] || '').trim();

  if (!name || !artistName) return null;

  const playcountRaw = obj.playcount ?? obj.plays ?? obj.scrobbles ?? 1;
  const playcount = String(parseInt(String(playcountRaw).replace(/[^0-9]/g, ''), 10) || 1);

  return {
    name,
    artist: { name: artistName },
    playcount,
    image: toImageArray(obj.image || obj.cover || obj.artwork),
    '@attr': { rank: String(index + 1) },
  };
}

/**
 * Parses either a JSON array (from the Last.fm snippet / API) or line-by-line text:
 * - "Artist - Title | 99 | https://..."
 * - "Artist - Title; 99"
 * - "Artist - Title (99)"
 * - "Artist - Title"
 */
export function parseImportedCollageData(rawText: string): CollageItem[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // 1. Try JSON first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed.items || parsed.albums || parsed.tracks || [parsed];
      const items = list
        .map((entry: any, idx: number) => normalizeParsedObject(entry, idx))
        .filter((item: CollageItem | null): item is CollageItem => item !== null);
      if (items.length > 0) return items;
    } catch {
      // Fall through to line-by-line parser
    }
  }

  // 2. Line-by-line text / CSV / TSV parser
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const results: CollageItem[] = [];

  for (const line of lines) {
    let artist = '';
    let name = '';
    let playcount = '1';
    let image = '';

    // Delimited format: Artist - Title | Plays | ImageURL (supports |, ;, \t)
    const parts = line.split(/\s*[|;\t]\s*/);
    const mainPart = parts[0] || '';

    if (parts.length >= 2) {
      const maybePlays = parseInt(parts[1].replace(/[^0-9]/g, ''), 10);
      if (!Number.isNaN(maybePlays) && maybePlays > 0) {
        playcount = String(maybePlays);
      } else if (parts[1].startsWith('http')) {
        image = parts[1];
      }
    }
    if (parts.length >= 3 && parts[2].startsWith('http')) {
      image = parts[2];
    }

    // Check for trailing "(123)" or "(123 plays)"
    let cleanMain = mainPart.trim();
    const parenMatch = cleanMain.match(/\s*\((\d+)\s*(?:plays|scrobbles)?\)\s*$/i);
    if (parenMatch) {
      playcount = parenMatch[1];
      cleanMain = cleanMain.slice(0, parenMatch.index).trim();
    }

    // Split "Artist - Title" or "Artist – Title"
    const dashMatch = cleanMain.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (dashMatch) {
      artist = dashMatch[1].trim();
      name = dashMatch[2].trim();
    } else if (parts.length >= 2 && !parts[1].startsWith('http') && Number.isNaN(Number(parts[1]))) {
      // Format: Artist | Title | Plays
      artist = parts[0].trim();
      name = parts[1].trim();
      if (parts[2]) {
        const p = parseInt(parts[2].replace(/[^0-9]/g, ''), 10);
        if (!Number.isNaN(p) && p > 0) playcount = String(p);
      }
      if (parts[3] && parts[3].startsWith('http')) {
        image = parts[3];
      }
    } else {
      // Fallback: treat entire string as title with Unknown Artist
      artist = 'Unknown Artist';
      name = cleanMain;
    }

    if (name) {
      results.push({
        name,
        artist: { name: artist || 'Unknown Artist' },
        playcount,
        image: toImageArray(image),
        '@attr': { rank: String(results.length + 1) },
      });
    }
  }

  return results;
}

/**
 * Fetches missing cover artwork from the free, CORS-enabled iTunes Search API.
 */
export async function enrichMissingCovers(
  items: CollageItem[],
  contentType: 'albums' | 'tracks'
): Promise<CollageItem[]> {
  const entity = contentType === 'albums' ? 'album' : 'song';

  const enriched = await Promise.all(
    items.map(async (item) => {
      const existingUrl = item.image?.find((i) => i['#text'])?.['#text'];
      if (existingUrl) return item;

      try {
        const term = encodeURIComponent(`${item.artist.name} ${item.name}`);
        const res = await fetch(
          `https://itunes.apple.com/search?term=${term}&entity=${entity}&limit=1`
        );
        if (!res.ok) return item;
        const data = await res.json();
        const artworkUrl100: string | undefined = data.results?.[0]?.artworkUrl100;
        if (!artworkUrl100) return item;

        const highResUrl = artworkUrl100.replace('100x100bb', '600x600bb');
        return {
          ...item,
          image: [{ size: 'extralarge' as const, '#text': highResUrl }],
        };
      } catch {
        return item;
      }
    })
  );

  return enriched;
}
