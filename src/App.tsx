import React, { useEffect, useState, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { UserProfileHeader } from './components/UserProfileHeader';
import { NowPlayingBanner } from './components/NowPlayingBanner';
import { CollageSection } from './components/CollageSection';
import { VaultSection } from './components/VaultSection';
import { StatsDashboard } from './components/StatsDashboard';
import { RecentTracksFeed } from './components/RecentTracksFeed';
import { SettingsModal } from './components/SettingsModal';
import { ParallaxBackground } from './components/ParallaxBackground';
import {
  getUserInfo,
  getRecentTracks,
  getStoredUsername,
  IS_LASTFM_API_ENABLED,
} from './services/lastfmApi';
import {
  VaultEntry,
  getVaultEntries,
  saveVaultEntry,
  deleteVaultEntry,
  renameVaultEntry,
} from './utils/importVault';
import { upgradeCoverUrl } from './utils/collageGenerator';
import { precacheCoverUrls } from './utils/coverCache';
import { LastFmRecentTrack, LastFmUser } from './types/lastfm';
import { useLanguage } from './i18n/LanguageContext';
import { Layers, BarChart3, History, Archive, Clock } from 'lucide-react';

export const App: React.FC = () => {
  const { t, language } = useLanguage();
  const [username, setUsername] = useState<string>(getStoredUsername());
  const [user, setUser] = useState<LastFmUser | null>(null);
  const [recentTracks, setRecentTracks] = useState<LastFmRecentTrack[]>([]);
  const [nowPlaying, setNowPlaying] = useState<LastFmRecentTrack | null>(null);
  const [loading, setLoading] = useState<boolean>(IS_LASTFM_API_ENABLED);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'collage' | 'vault' | 'stats' | 'history'>('collage');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>(() => getVaultEntries());
  const [activeVaultEntry, setActiveVaultEntry] = useState<VaultEntry | null>(
    () => getVaultEntries()[0] ?? null
  );

  // Ensure active Vault entry's covers are cached for offline collage generation
  useEffect(() => {
    if (!activeVaultEntry?.items?.length) return;
    const urls = activeVaultEntry.items
      .map((item) => item.image?.find((i) => i['#text'])?.['#text'] || '')
      .filter(Boolean)
      .map(upgradeCoverUrl);
    void precacheCoverUrls(urls);
  }, [activeVaultEntry]);

  const handleSaveToVault = useCallback(
    (input: Omit<VaultEntry, 'id' | 'createdAt'>) => {
      const { entries, created } = saveVaultEntry(input);
      setVaultEntries(entries);
      setActiveVaultEntry(created);
    },
    []
  );

  const handleSelectVaultEntry = useCallback((entry: VaultEntry) => {
    setActiveVaultEntry(entry);
    setActiveTab('collage');
  }, []);

  const handleDeleteVaultEntry = useCallback((id: string) => {
    const remaining = deleteVaultEntry(id);
    setVaultEntries(remaining);
    setActiveVaultEntry((prev) => (prev?.id === id ? remaining[0] ?? null : prev));
  }, []);

  const handleRenameVaultEntry = useCallback((id: string, newName: string) => {
    setVaultEntries(renameVaultEntry(id, newName));
    setActiveVaultEntry((prev) => (prev?.id === id ? { ...prev, name: newName } : prev));
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const currentUsername = getStoredUsername();
      setUsername(currentUsername);

      const [userData, recentData] = await Promise.all([
        getUserInfo(currentUsername),
        getRecentTracks(currentUsername, 25),
      ]);

      setUser(userData);
      setRecentTracks(recentData.tracks);
      setNowPlaying(recentData.nowPlaying);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error loading Last.fm data');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!IS_LASTFM_API_ENABLED) {
      setLoading(false);
      return;
    }

    loadData();

    // Auto-refresh now playing every 30 seconds
    const interval = setInterval(() => {
      loadData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [loadData]);

  const handleSettingsSaved = () => {
    setUsername(getStoredUsername());
    if (IS_LASTFM_API_ENABLED) {
      loadData();
    }
  };

  return (
    <div className="min-h-screen bg-neu-bg text-neu-text flex flex-col font-sans selection:bg-lastfm-red selection:text-white relative overflow-x-hidden">
      {/* Dynamic Parallax Background Layers */}
      <ParallaxBackground />

      {/* Navbar */}
      <Navbar
        username={username}
        isRefreshing={isRefreshing}
        showRefresh={IS_LASTFM_API_ENABLED}
        onRefresh={() => loadData(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8 relative z-10">
        {IS_LASTFM_API_ENABLED && error && (
          <div className="neu-card p-4 bg-red-950/40 border border-lastfm-red/40 text-red-200 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={() => loadData()}
              className="px-3 py-1 bg-lastfm-red text-white text-xs font-bold rounded-lg hover:bg-lastfm-hover cursor-pointer"
            >
              {t.general.retry}
            </button>
          </div>
        )}

        {IS_LASTFM_API_ENABLED && (
          <>
            {/* User Hero Profile */}
            <UserProfileHeader user={user} loading={loading} />

            {/* Now Playing or Last Played Banner */}
            <NowPlayingBanner
              nowPlaying={nowPlaying}
              lastScrobbled={recentTracks.length > 0 ? recentTracks[0] : null}
            />
          </>
        )}

        {/* Last Fetched / Active Vault Status Bar */}
        {activeVaultEntry && (
          <div className="neu-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border border-white/10">
            <div className="flex flex-wrap items-center gap-2 text-neutral-300">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shrink-0" />
              <Clock className="w-3.5 h-3.5 text-lastfm-red shrink-0" />
              <span className="font-bold text-neutral-400">{t.vault.lastFetched}:</span>
              <span className="font-mono font-bold text-white">
                {(() => {
                  const d = new Date(activeVaultEntry.createdAt);
                  if (Number.isNaN(d.getTime())) return activeVaultEntry.createdAt;
                  if (language === 'de') {
                    const dd = String(d.getDate()).padStart(2, '0');
                    const mm = String(d.getMonth() + 1).padStart(2, '0');
                    const yyyy = d.getFullYear();
                    const hh = String(d.getHours()).padStart(2, '0');
                    const min = String(d.getMinutes()).padStart(2, '0');
                    return `${dd}.${mm}.${yyyy}, ${hh}:${min}`;
                  }
                  return d.toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                })()}
              </span>
              <span className="text-neutral-600">•</span>
              <span className="font-bold text-white truncate max-w-[260px]">
                {activeVaultEntry.name}
              </span>
              <span className="text-neutral-400">
                ({t.vault.itemsCount.replace('{count}', String(activeVaultEntry.items.length))})
              </span>
            </div>

            {activeTab !== 'vault' && (
              <button
                type="button"
                onClick={() => setActiveTab('vault')}
                className="neu-button px-2.5 py-1 rounded-lg text-[11px] font-bold text-neutral-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Archive className="w-3 h-3 text-lastfm-red" />
                <span>{t.vault.switchVault}</span>
              </button>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex justify-center sm:justify-start">
          <div className="neu-card p-1.5 flex gap-2 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('collage')}
              className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'collage'
                  ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                  : 'neu-button text-neutral-300 hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>{t.tabs.collage}</span>
            </button>

            <button
              onClick={() => setActiveTab('vault')}
              className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'vault'
                  ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                  : 'neu-button text-neutral-300 hover:text-white'
              }`}
            >
              <Archive className="w-4 h-4" />
              <span>{t.tabs.vault}</span>
              {vaultEntries.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-lastfm-red/20 text-lastfm-red text-[10px] font-black leading-none">
                  {vaultEntries.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('stats')}
              className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'stats'
                  ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                  : 'neu-button text-neutral-300 hover:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>{t.tabs.stats}</span>
            </button>

            {IS_LASTFM_API_ENABLED && (
              <button
                onClick={() => setActiveTab('history')}
                className={`flex-1 sm:flex-initial px-5 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'history'
                    ? 'neu-button-active text-lastfm-red border border-lastfm-red/40'
                    : 'neu-button text-neutral-300 hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                <span>{t.tabs.history}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Content */}
        <div className="min-h-[500px]">
          {activeTab === 'collage' && (
            <CollageSection
              activeVaultEntry={activeVaultEntry}
              onSaveToVault={handleSaveToVault}
            />
          )}
          {activeTab === 'vault' && (
            <VaultSection
              entries={vaultEntries}
              activeVaultId={activeVaultEntry?.id || null}
              onSelectEntry={handleSelectVaultEntry}
              onSaveEntry={handleSaveToVault}
              onDeleteEntry={handleDeleteVaultEntry}
              onRenameEntry={handleRenameVaultEntry}
            />
          )}
          {activeTab === 'stats' && (
            <StatsDashboard user={user} activeVaultEntry={activeVaultEntry} />
          )}
          {activeTab === 'history' && (
            <RecentTracksFeed tracks={recentTracks} loading={loading} />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 text-center text-xs text-neutral-400 relative z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-medium">
            <span>{t.footer.madeFor}</span>
            <span className="text-white font-bold">@{username}</span>
            <span>— {t.footer.craftedWith}</span>
          </div>
          <div className="flex items-center gap-1.5 text-neutral-400">
            <span>{t.footer.poweredBy}</span>
            <a
              href="https://www.last.fm"
              target="_blank"
              rel="noreferrer"
              className="text-lastfm-red font-bold hover:underline"
            >
              Last.fm
            </a>
          </div>
        </div>
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSettingsSaved}
      />
    </div>
  );
};

export default App;
