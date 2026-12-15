import { CollageItem, upgradeCoverUrl } from './collageGenerator';
import { precacheCoverUrls } from './coverCache';
import vaultSeed from '../data/vaultSeed.json';

export interface VaultEntry {
  id: string;
  name: string;
  contentType: 'albums' | 'tracks';
  periodLabel?: string;
  createdAt: string;
  items: CollageItem[];
}

const VAULT_STORAGE_KEY = 'lastfm_import_vault';
const VAULT_DELETED_IDS_KEY = 'lastfm_import_vault_deleted';

function getDeletedSeedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(VAULT_DELETED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function getVaultEntries(): VaultEntry[] {
  let localEntries: VaultEntry[] = [];
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) localEntries = parsed;
    }
  } catch {
    localEntries = [];
  }

  const deletedIds = getDeletedSeedIds();
  const seenIds = new Set(localEntries.map((e) => e.id));
  const seedEntries = (vaultSeed as VaultEntry[]).filter(
    (e) => e && e.id && !seenIds.has(e.id) && !deletedIds.has(e.id)
  );

  return [...localEntries, ...seedEntries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function persistVaultEntries(entries: VaultEntry[]): void {
  try {
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveVaultEntry(
  input: Omit<VaultEntry, 'id' | 'createdAt'>
): { entries: VaultEntry[]; created: VaultEntry } {
  const existing = getVaultEntries();
  const created: VaultEntry = {
    ...input,
    id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [created, ...existing];
  persistVaultEntries(updated);

  // Pre-cache all upgraded cover images in browser Cache API for offline use
  const urls = created.items
    .map((item) => item.image?.find((i) => i['#text'])?.['#text'] || '')
    .filter(Boolean)
    .map(upgradeCoverUrl);
  void precacheCoverUrls(urls);

  return { entries: updated, created };
}

export function deleteVaultEntry(id: string): VaultEntry[] {
  const deletedIds = getDeletedSeedIds();
  deletedIds.add(id);
  try {
    localStorage.setItem(VAULT_DELETED_IDS_KEY, JSON.stringify(Array.from(deletedIds)));
  } catch {
    // Ignore storage quota errors
  }

  const updated = getVaultEntries().filter((e) => e.id !== id);
  persistVaultEntries(updated);
  return updated;
}

export function renameVaultEntry(id: string, name: string): VaultEntry[] {
  const trimmed = name.trim();
  if (!trimmed) return getVaultEntries();
  const updated = getVaultEntries().map((e) =>
    e.id === id ? { ...e, name: trimmed } : e
  );
  persistVaultEntries(updated);
  return updated;
}
