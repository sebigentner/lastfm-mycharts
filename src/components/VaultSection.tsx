import React, { useRef, useState } from 'react';
import { VaultEntry } from '../utils/importVault';
import { parseImportedCollageData, enrichMissingCovers } from '../utils/importParser';
import { CollageItem } from '../utils/collageGenerator';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Archive,
  Check,
  Disc3,
  Download,
  Edit3,
  FileText,
  Layers,
  Loader2,
  Music,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';

interface VaultSectionProps {
  entries: VaultEntry[];
  activeVaultId: string | null;
  onSelectEntry: (entry: VaultEntry) => void;
  onSaveEntry: (input: Omit<VaultEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (id: string) => void;
  onRenameEntry: (id: string, name: string) => void;
}

export const VaultSection: React.FC<VaultSectionProps> = ({
  entries,
  activeVaultId,
  onSelectEntry,
  onSaveEntry,
  onDeleteEntry,
  onRenameEntry,
}) => {
  const { t, language } = useLanguage();
  const [name, setName] = useState('');
  const [periodLabel, setPeriodLabel] = useState('');
  const [contentType, setContentType] = useState<'albums' | 'tracks'>('albums');
  const [rawText, setRawText] = useState('');
  const [autoFetchCovers, setAutoFetchCovers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Check if there is an active manual import in localStorage that can be saved in 1 click
  const currentImportItems: CollageItem[] = (() => {
    try {
      const saved = localStorage.getItem('lastfm_imported_collage_items');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const formatDate = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    if (language === 'de') {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}.${mm}.${yyyy}`;
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleSaveNew = async (textOverride?: string) => {
    const sourceText = textOverride ?? rawText;
    setError(null);
    let parsed = parseImportedCollageData(sourceText);
    if (parsed.length === 0) {
      setError(t.collage.importParseError);
      return;
    }

    if (autoFetchCovers) {
      setSaving(true);
      try {
        parsed = await enrichMissingCovers(parsed, contentType);
      } finally {
        setSaving(false);
      }
    }

    const defaultLabel = `${contentType === 'albums' ? t.collage.albums : t.collage.tracks} (${formatDate(new Date().toISOString())})`;
    onSaveEntry({
      name: name.trim() || defaultLabel,
      contentType,
      periodLabel: periodLabel.trim() || undefined,
      items: parsed,
    });

    setName('');
    setPeriodLabel('');
    setRawText('');
  };

  const handleSaveCurrentImport = () => {
    if (currentImportItems.length === 0) return;
    const defaultLabel = `Import (${formatDate(new Date().toISOString())})`;
    onSaveEntry({
      name: name.trim() || defaultLabel,
      contentType,
      periodLabel: periodLabel.trim() || undefined,
      items: currentImportItems,
    });
    setName('');
    setPeriodLabel('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      setRawText(content);
      if (!name.trim()) {
        setName(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportEntry = (entry: VaultEntry) => {
    const blob = new Blob([JSON.stringify(entry.items, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${entry.name.replace(/[^a-z0-9-_]+/gi, '_')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const commitRename = (id: string) => {
    if (editingName.trim()) {
      onRenameEntry(id, editingName.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-lastfm-red/10 border border-lastfm-red/20 text-lastfm-red">
              <Archive className="w-5 h-5" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {t.vault.titlePrefix} <span className="text-lastfm-red">{t.vault.titleHighlight}</span>
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-neu-muted mt-1">{t.vault.subtitle}</p>
        </div>

        {currentImportItems.length > 0 && (
          <button
            type="button"
            onClick={handleSaveCurrentImport}
            className="neu-button-red px-4 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-2 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.vault.saveCurrentBtn.replace('{count}', String(currentImportItems.length))}</span>
          </button>
        )}
      </div>

      {/* Add New Snapshot Card */}
      <div className="neu-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-lastfm-red" />
            <span>{t.vault.newSnapshot}</span>
          </h3>

          <div className="neu-card-sm p-1 flex items-center gap-1 rounded-xl">
            <button
              type="button"
              onClick={() => setContentType('albums')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                contentType === 'albums'
                  ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Disc3 className="w-3 h-3" />
              <span>{t.collage.albums}</span>
            </button>
            <button
              type="button"
              onClick={() => setContentType('tracks')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                contentType === 'tracks'
                  ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Music className="w-3 h-3" />
              <span>{t.collage.tracks}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.vault.namePlaceholder}
            className="neu-inset rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 bg-black/40 border border-white/10 focus:border-lastfm-red/50 focus:outline-none"
          />
          <input
            type="text"
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder={t.vault.periodPlaceholder}
            className="neu-inset rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 bg-black/40 border border-white/10 focus:border-lastfm-red/50 focus:outline-none"
          />
        </div>

        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={t.vault.pastePlaceholder}
          rows={3}
          className="w-full neu-inset rounded-xl p-2.5 text-xs text-white placeholder-neutral-500 bg-black/40 border border-white/10 focus:border-lastfm-red/50 focus:outline-none font-mono resize-y"
        />

        {error && (
          <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800/40 text-red-200 text-xs">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="neu-button px-3 py-1.5 rounded-lg text-[11px] font-semibold text-neutral-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3 h-3 text-lastfm-red" />
              <span>{t.collage.importUploadFile}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoFetchCovers(!autoFetchCovers)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                autoFetchCovers
                  ? 'neu-button-active text-white border border-white/20'
                  : 'neu-button text-neutral-400'
              }`}
            >
              <div
                className={`w-3.5 h-3.5 rounded flex items-center justify-center ${
                  autoFetchCovers ? 'bg-lastfm-red text-white' : 'bg-neutral-800'
                }`}
              >
                {autoFetchCovers && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </div>
              <span>{t.collage.importAutoCovers}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSaveNew()}
              disabled={!rawText.trim() || saving}
              className="neu-button-red px-4 py-1.5 rounded-lg text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Layers className="w-3.5 h-3.5" />
              )}
              <span>{saving ? t.collage.importEnriching : t.vault.saveSnapshot}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Vault Entries Grid */}
      {entries.length === 0 ? (
        <div className="neu-card p-10 text-center space-y-2">
          <Archive className="w-10 h-10 text-neutral-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">{t.vault.emptyTitle}</h3>
          <p className="text-xs text-neutral-400 max-w-md mx-auto">{t.vault.emptyDesc}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {entries.map((entry) => {
            const isActive = entry.id === activeVaultId;
            const totalScrobbles = entry.items.reduce(
              (sum, item) => sum + (parseInt(item.playcount || '0', 10) || 0),
              0
            );
            const previewCovers = entry.items
              .slice(0, 4)
              .map((it) => it.image?.find((i) => i['#text'])?.['#text'] || '');

            return (
              <div
                key={entry.id}
                className={`neu-card p-4 flex flex-col justify-between gap-4 transition-all ${
                  isActive ? 'border border-lastfm-red/50 ring-1 ring-lastfm-red/30' : ''
                }`}
              >
                <div className="flex gap-3.5 items-start">
                  {/* 2x2 Cover Mosaic */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/60 border border-white/10 grid grid-cols-2 grid-rows-2 shrink-0">
                    {[0, 1, 2, 3].map((slot) =>
                      previewCovers[slot] ? (
                        <img
                          key={slot}
                          src={previewCovers[slot]}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div key={slot} className="bg-neutral-900" />
                      )
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-bold text-neutral-300 uppercase flex items-center gap-1">
                        {entry.contentType === 'albums' ? (
                          <Disc3 className="w-2.5 h-2.5 text-lastfm-red" />
                        ) : (
                          <Music className="w-2.5 h-2.5 text-lastfm-red" />
                        )}
                        {entry.contentType === 'albums' ? t.collage.albums : t.collage.tracks}
                      </span>
                      {entry.periodLabel && (
                        <span className="px-1.5 py-0.5 rounded bg-lastfm-red/10 border border-lastfm-red/25 text-[10px] font-bold text-lastfm-red">
                          {entry.periodLabel}
                        </span>
                      )}
                      {isActive && (
                        <span className="px-1.5 py-0.5 rounded bg-green-500/15 border border-green-500/30 text-[10px] font-bold text-green-400">
                          {t.vault.activeBadge}
                        </span>
                      )}
                    </div>

                    {editingId === entry.id ? (
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onBlur={() => commitRename(entry.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(entry.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="w-full bg-black/50 border border-lastfm-red/50 rounded px-2 py-0.5 text-xs font-bold text-white focus:outline-none"
                      />
                    ) : (
                      <h4 className="text-sm font-extrabold text-white truncate" title={entry.name}>
                        {entry.name}
                      </h4>
                    )}

                    <div className="text-[11px] text-neutral-400 mt-1 flex flex-wrap gap-x-2">
                      <span>{t.vault.itemsCount.replace('{count}', String(entry.items.length))}</span>
                      <span>•</span>
                      <span>{t.vault.scrobblesTotal.replace('{count}', totalScrobbles.toLocaleString())}</span>
                      <span>•</span>
                      <span>{formatDate(entry.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                  <button
                    type="button"
                    onClick={() => onSelectEntry(entry)}
                    className="neu-button-red px-3.5 py-1.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer flex-1 justify-center"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t.vault.loadIntoPage}</span>
                  </button>

                  <button
                    type="button"
                    title={t.vault.rename}
                    onClick={() => {
                      setEditingId(entry.id);
                      setEditingName(entry.name);
                    }}
                    className="neu-button p-2 rounded-xl text-neutral-300 hover:text-white cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    title={t.vault.exportJson}
                    onClick={() => handleExportEntry(entry)}
                    className="neu-button p-2 rounded-xl text-neutral-300 hover:text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    title={t.vault.delete}
                    onClick={() => onDeleteEntry(entry.id)}
                    className="neu-button p-2 rounded-xl text-neutral-400 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
