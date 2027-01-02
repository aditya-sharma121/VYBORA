import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Download,
  Home,
  Library,
  ListMusic,
  RefreshCw,
  Search,
  Server,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AuthScreen } from '@/components/AuthScreen';
import { MiniPlayerBar } from '@/components/MiniPlayerBar';
import { SplashScreen } from '@/components/SplashScreen';
import { VyboraLogo } from '@/components/VyboraLogo';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LibraryProvider, useLibrary } from '@/context/LibraryContext';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { ServerProvider, useServer } from '@/context/ServerContext';
import { UpdateProvider, useAppUpdate } from '@/context/UpdateContext';
const FullPlayerModal = lazy(() => import('@/components/FullPlayerModal').then((module) => ({ default: module.FullPlayerModal })));
const AdminScreen = lazy(() => import('@/screens/AdminScreen').then((module) => ({ default: module.AdminScreen })));
const HomeScreen = lazy(() => import('@/screens/HomeScreen').then((module) => ({ default: module.HomeScreen })));
const LibraryScreen = lazy(() => import('@/screens/LibraryScreen').then((module) => ({ default: module.LibraryScreen })));
const PlaylistsScreen = lazy(() => import('@/screens/PlaylistsScreen').then((module) => ({ default: module.PlaylistsScreen })));
const ProfileScreen = lazy(() => import('@/screens/ProfileScreen').then((module) => ({ default: module.ProfileScreen })));
const SearchScreen = lazy(() => import('@/screens/SearchScreen').then((module) => ({ default: module.SearchScreen })));
import type { AppScreen } from '@/types/music';

function preloadScreen(screen: AppScreen): void {
  switch (screen) {
    case 'home': void import('@/screens/HomeScreen').catch(() => undefined); break;
    case 'search': void import('@/screens/SearchScreen').catch(() => undefined); break;
    case 'library': void import('@/screens/LibraryScreen').catch(() => undefined); break;
    case 'playlists': void import('@/screens/PlaylistsScreen').catch(() => undefined); break;
    case 'profile': void import('@/screens/ProfileScreen').catch(() => undefined); break;
    case 'admin': void import('@/screens/AdminScreen').catch(() => undefined); break;
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const VyboraShell: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { liveNotice, clearLiveNotice } = useLibrary();
  const { currentSong, isPlaying } = usePlayer();
  const { connectionStatus: apStatus, isConfigured: isApConfigured } = useServer();
  const { updateAvailable, isUpdating, dismissed, applyUpdate, dismissBanner } = useAppUpdate();
  const [showSplash, setShowSplash] = useState(true);
  const [screen, setScreen] = useState<AppScreen>('home');
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 350);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialView = params.get('view');
    if (initialView === 'search' || initialView === 'library' || initialView === 'playlists') {
      setScreen(initialView);
    }
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };

  if (showSplash || isLoading) {
    return <SplashScreen />;
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const navItems: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="h-5 w-5" /> },
    { id: 'search', label: 'Search', icon: <Search className="h-5 w-5" /> },
    { id: 'library', label: 'Library', icon: <Library className="h-5 w-5" /> },
    { id: 'playlists', label: 'Playlists', icon: <ListMusic className="h-5 w-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="h-5 w-5" /> },
  ];

  if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'Admin', icon: <Shield className="h-5 w-5" /> });
  }

  return (
    <div className="flex min-h-screen bg-[#050508] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-20 w-64 flex-col border-r border-white/8 bg-[#07070c] px-4 py-6">
        <button
          type="button"
          onClick={() => setScreen('home')}
          className="px-2 text-left"
        >
          <VyboraLogo size={38} showWordmark showTagline />
        </button>

        <nav className="mt-8 flex-1 space-y-1.5">
          {navItems.map((item) => {
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                onPointerDown={() => preloadScreen(item.id)}
                onFocus={() => preloadScreen(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-violet-500/15 text-violet-200 border border-violet-500/25'
                    : 'border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span className={active ? 'text-violet-400' : ''}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </nav>

        {installPrompt && (
          <button
            type="button"
            onClick={() => void handleInstallPwa()}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-3 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 transition"
          >
            <Download className="h-4 w-4" />
            Install VYBORA App
          </button>
        )}

        <button
          type="button"
          onClick={() => setScreen('profile')}
          className="mb-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-300 hover:border-violet-500/40 transition"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Server className="h-3.5 w-3.5 text-violet-400 shrink-0" />
            <span className="truncate">AP Music Server</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
              !isApConfigured
                ? 'text-zinc-500'
                : apStatus === 'online'
                ? 'text-emerald-400'
                : apStatus === 'checking'
                ? 'text-amber-300'
                : 'text-red-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                !isApConfigured
                  ? 'bg-zinc-500'
                  : apStatus === 'online'
                  ? 'bg-emerald-400'
                  : apStatus === 'checking'
                  ? 'bg-amber-300'
                  : 'bg-red-400'
              }`}
            />
            {!isApConfigured
              ? 'Setup'
              : apStatus === 'online'
              ? 'Online'
              : apStatus === 'checking'
              ? 'Checking'
              : 'Offline'}
          </span>
        </button>

        <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-3.5">
          <p className="text-xs font-semibold text-zinc-200 truncate">{user?.display_name}</p>
          <p className="text-[11px] text-zinc-500 truncate">{user?.email}</p>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`flex-1 md:pl-64 ${
          currentSong ? 'pb-40 md:pb-28' : 'pb-24 md:pb-10'
        }`}
      >
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex md:hidden items-center justify-between border-b border-white/8 vyb-glass px-4 py-3">
          <VyboraLogo size={30} showWordmark />
          <div className="flex items-center gap-2">
            {isApConfigured && (
              <button
                type="button"
                onClick={() => setScreen('profile')}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-zinc-200"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    apStatus === 'online'
                      ? 'bg-emerald-400'
                      : apStatus === 'checking'
                      ? 'bg-amber-300'
                      : 'bg-red-400'
                  }`}
                />
                {apStatus === 'online' ? 'Server Online' : apStatus === 'checking' ? 'Checking' : 'Offline'}
              </button>
            )}
            {installPrompt && (
              <button
                type="button"
                onClick={() => void handleInstallPwa()}
                aria-label="Install app"
                className="rounded-full border border-violet-500/40 bg-violet-500/15 p-2 text-violet-200"
              >
                <Download className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreen('profile')}
              className="flex h-8 w-8 items-center justify-center rounded-full vyb-accent-gradient text-xs font-bold text-white"
            >
              {user?.display_name?.slice(0, 1).toUpperCase() || 'V'}
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6">
          <Suspense
            fallback={
              <div className="min-h-[45vh] animate-pulse rounded-2xl bg-white/[0.025]" aria-label="Loading screen" />
            }
          >
            {screen === 'home' && <HomeScreen onNavigate={setScreen} />}
            {screen === 'search' && <SearchScreen />}
            {screen === 'library' && <LibraryScreen />}
            {screen === 'playlists' && <PlaylistsScreen />}
            {screen === 'profile' && <ProfileScreen />}
            {screen === 'admin' && <AdminScreen />}
          </Suspense>
        </div>
      </main>

      {/* Persistent Bottom Mini Player */}
      <MiniPlayerBar onOpenFullPlayer={() => setFullPlayerOpen(true)} />

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden items-center justify-around border-t border-white/10 vyb-glass h-16 px-2">
        {navItems.slice(0, 5).map((item) => {
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              onPointerDown={() => preloadScreen(item.id)}
              onFocus={() => preloadScreen(item.id)}
              className={`flex flex-col items-center justify-center gap-1 px-2 py-1 text-[10px] font-medium transition ${
                active ? 'text-violet-400' : 'text-zinc-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full Screen Player Modal */}
      {fullPlayerOpen && (
        <Suspense fallback={null}>
          <FullPlayerModal open={fullPlayerOpen} onClose={() => setFullPlayerOpen(false)} />
        </Suspense>
      )}

      {/* Live Catalogue Sync Toast */}
      {liveNotice && (
        <div className="fixed top-4 right-4 z-40 flex items-center gap-2.5 rounded-2xl border border-violet-500/35 bg-[#12111d]/95 px-4 py-2.5 text-xs font-medium text-violet-100 shadow-2xl backdrop-blur-xl animate-vyb-fade">
          <Sparkles className="h-4 w-4 text-violet-400 shrink-0" />
          <span>{liveNotice}</span>
          <button
            type="button"
            onClick={clearLiveNotice}
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Safe Automatic App Update Banner (shown when audio is playing or updating) */}
      {updateAvailable && !dismissed && (
        <div className="fixed bottom-36 md:bottom-24 right-4 z-40 flex max-w-sm items-center gap-3 rounded-2xl border border-violet-500/40 bg-[#12111d]/95 px-4 py-3 text-xs text-zinc-100 shadow-2xl backdrop-blur-xl animate-vyb-fade">
          <RefreshCw className={`h-4 w-4 text-violet-400 shrink-0 ${isUpdating ? 'animate-spin' : ''}`} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-white">
              {isUpdating ? 'Updating VYBORA...' : 'New VYBORA update ready'}
            </p>
            <p className="text-[11px] text-zinc-400">
              {isPlaying
                ? 'Waiting so your track keeps playing, or update now.'
                : 'Refreshing app assets safely...'}
            </p>
          </div>
          {!isUpdating && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void applyUpdate()}
                className="rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-500 transition"
              >
                Update
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Later"
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <ServerProvider>
        <LibraryProvider>
          <PlayerProvider>
            <UpdateProvider>
              <VyboraShell />
            </UpdateProvider>
          </PlayerProvider>
        </LibraryProvider>
      </ServerProvider>
    </AuthProvider>
  );
};

export default App;
