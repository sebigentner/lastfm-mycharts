const COVER_CACHE_NAME = 'lastfm-cover-cache-v1';

function loadImageFromBlobUrl(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode cached image blob'));
    };
    img.src = objectUrl;
  });
}

function loadImageDirect(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

/**
 * Loads a cover image from the browser Cache API if available,
 * otherwise fetches it with CORS, caches it for offline use, and decodes it.
 */
export async function loadCachedImage(url: string): Promise<HTMLImageElement> {
  if (!url) throw new Error('No image URL');

  if (typeof caches === 'undefined') {
    return loadImageDirect(url);
  }

  try {
    const cache = await caches.open(COVER_CACHE_NAME);
    const cached = await cache.match(url);
    if (cached && cached.ok) {
      const blob = await cached.blob();
      return await loadImageFromBlobUrl(blob);
    }

    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }

    await cache.put(url, response.clone());
    const blob = await response.blob();
    return await loadImageFromBlobUrl(blob);
  } catch {
    return loadImageDirect(url);
  }
}

/**
 * Pre-caches cover URLs in the background so Vault entries work offline.
 */
export async function precacheCoverUrls(urls: string[]): Promise<void> {
  if (typeof caches === 'undefined' || urls.length === 0) return;

  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  const cache = await caches.open(COVER_CACHE_NAME);

  const batchSize = 6;
  for (let i = 0; i < uniqueUrls.length; i += batchSize) {
    const batch = uniqueUrls.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const existing = await cache.match(url);
          if (existing) return;
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) {
            await cache.put(url, res);
          }
        } catch {
          // Ignore individual cover fetch failures
        }
      })
    );
  }
}
