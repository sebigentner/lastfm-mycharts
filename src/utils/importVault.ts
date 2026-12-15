import { CollageItem, upgradeCoverUrl } from './collageGenerator';
import { precacheCoverUrls } from './coverCache';

export interface VaultEntry {
  id: string;
  name: string;
  contentType: 'albums' | 'tracks';
  periodLabel?: string;
  createdAt: string;
  items: CollageItem[];
}

const VAULT_STORAGE_KEY = 'lastfm_import_vault';

export function getVaultEntries(): VaultEntry[] {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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
