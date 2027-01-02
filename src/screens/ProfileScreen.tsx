import React, { useState } from 'react';
import { Check, LogOut, Palette, Radio, RefreshCw, Server, Shield, Sliders, User, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLibrary } from '@/context/LibraryContext';
import { useServer } from '@/context/ServerContext';
import { useAppUpdate } from '@/context/UpdateContext';
import { isLocalhostUrl } from '@/lib/apMusicApi';
import type { AccentTheme, AudioQuality } from '@/types/music';

const THEMES: Array<{ id: AccentTheme; label: string; swatch: string }> = [
  { id: 'violet', label: 'Electric Violet', swatch: '#8b5cf6' },
  { id: 'amethyst', label: 'Deep Amethyst', swatch: '#a855f7' },
  { id: 'midnight', label: 'Midnight Indigo', swatch: '#6366f1' },
  { id: 'orchid', label: 'Neon Orchid', swatch: '#d946ef' },
];

export const ProfileScreen: React.FC = () => {
  const { user, mode, updateProfile, signOut } = useAuth();
  const { realtimeStatus, refreshLibrary } = useLibrary();
  const {
    serverUrl,
    connectionStatus,
    totalSongs,
    latencyMs,
    lastCheckedAt: serverCheckedAt,
    lastError: serverError,
    autoSyncEnabled,
    setAutoSyncEnabled,
    setServerUrl,
    disconnectServer,
    testConnection,
  } = useServer();
  const {
    currentVersion,
    latestVersion,
    updateAvailable,
    isChecking,
    lastCheckedAt,
    checkForUpdates,
    applyUpdate,
  } = useAppUpdate();
  const [displayName, setDisplayName] = useState(user?.display_name ?? '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [updateCheckMsg, setUpdateCheckMsg] = useState<string | null>(null);
  const [serverInput, setServerInput] = useState(serverUrl);
  const [testingServer, setTestingServer] = useState(false);
  const [serverMsg, setServerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user) return null;

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfile({ display_name: displayName });
    if (!res.error) {
      setSavedMsg('Profile saved.');
      setTimeout(() => setSavedMsg(null), 2200);
    }
  };

  return (
    <div className="space-y-6 animate-vyb-fade pb-6 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage your account, audio preferences, and AMOLED accent theme.
        </p>
      </div>

      {/* AP Music Server Settings */}
      <section className="rounded-3xl border border-violet-500/25 bg-[#0b0b12] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Server className="h-4 w-4 text-violet-400" />
            AP Music Server Settings
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              connectionStatus === 'online'
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                : connectionStatus === 'checking'
                ? 'border-amber-500/30 bg-amber-500/15 text-amber-200'
                : connectionStatus === 'offline'
                ? 'border-red-500/30 bg-red-500/15 text-red-200'
                : 'border-white/10 bg-white/[0.04] text-zinc-400'
            }`}
          >
            {connectionStatus === 'online' ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            {connectionStatus === 'online'
              ? `Online${latencyMs !== null ? ` • ${latencyMs}ms` : ''}`
              : connectionStatus === 'checking'
              ? 'Connecting...'
              : connectionStatus === 'offline'
              ? 'Offline'
              : 'Not Configured'}
          </span>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          Connect to your Termux AP Music Server. Use <code className="rounded bg-black/40 px-1 text-zinc-200">http://localhost:8080</code> only on the same Android device; devices on the same Wi-Fi should use the tablet&apos;s LAN IP. To let users outside your Wi-Fi access the same catalogue, configure a stable public HTTPS server URL in the app build (VITE_AP_SERVER_URL) or enter that URL here. A localhost or private LAN address is not reachable by public users.
        </p>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setTestingServer(true);
            setServerMsg(null);
            try {
              const res = await setServerUrl(serverInput);
              if (res.ok) {
                setServerMsg({
                  type: 'ok',
                  text: res.status
                    ? `Connected! Server reports ${res.status.totalSongs} songs.`
                    : 'Server configuration cleared.',
                });
                if (res.status) await refreshLibrary();
              } else {
                setServerMsg({ type: 'err', text: res.error ?? 'Connection failed.' });
              }
            } finally {
              setTestingServer(false);
            }
          }}
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={serverInput}
              onChange={(e) => setServerInput(e.target.value)}
              placeholder="http://192.168.1.100:8080"
              className="flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={testingServer}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 transition"
            >
              {testingServer ? 'Testing...' : 'Save & Test Connection'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setServerInput('http://localhost:8080')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-zinc-300 hover:bg-white/[0.08] transition"
            >
              Same device (localhost:8080)
            </button>
            {serverUrl && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    setTestingServer(true);
                    const res = await testConnection();
                    setTestingServer(false);
                    setServerMsg(
                      res.ok
                        ? {
                            type: 'ok',
                            text: `Online • ${res.status?.totalSongs ?? 0} songs (${res.status?.latencyMs ?? 0}ms)`,
                          }
                        : { type: 'err', text: res.error ?? 'Connection failed.' }
                    );
                    if (res.ok) await refreshLibrary();
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-zinc-300 hover:bg-white/[0.08] transition"
                >
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    disconnectServer();
                    setServerInput('');
                    setServerMsg(null);
                  }}
                  className="rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-red-200 hover:bg-red-500/20 transition"
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </form>

        {serverInput && isLocalhostUrl(serverInput) && (
          <p className="text-[11px] text-amber-300/90">
            Note: <code>localhost</code> only works when VYBORA and Termux run on the same Android device.
          </p>
        )}

        {serverMsg && (
          <p className={`text-xs ${serverMsg.type === 'ok' ? 'text-emerald-400' : 'text-red-300'}`}>
            {serverMsg.text}
          </p>
        )}

        {!serverMsg && serverError && connectionStatus === 'offline' && (
          <p className="text-xs text-red-300">{serverError}</p>
        )}

        {serverUrl && (
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
            <div>
              <span>
                Library count: <strong className="text-zinc-200">{totalSongs ?? '—'}</strong>
              </span>
              {serverCheckedAt && (
                <span className="ml-3 text-[11px] text-zinc-500">
                  Checked {new Date(serverCheckedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
            <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSyncEnabled}
                onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Auto-sync Downloads uploads (10s)
            </label>
          </div>
        )}
      </section>

      {/* Account Card */}
      <section className="rounded-3xl border border-white/8 bg-[#0b0b12] p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl vyb-accent-gradient text-2xl font-bold text-white shadow-[0_0_24px_var(--vyb-accent-glow)]">
            {user.display_name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white">{user.display_name}</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-200">
                <Shield className="h-3 w-3" />
                {user.role}
              </span>
            </div>
            <p className="text-xs text-zinc-400">{user.email}</p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Mode: {mode === 'supabase' ? 'Connected to Supabase Cloud' : 'Local Preview (no backend env vars)'}
            </p>
          </div>
        </div>

        <form onSubmit={saveName} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition"
          >
            Save Name
          </button>
        </form>
        {savedMsg && (
          <p className="flex items-center gap-1.5 text-xs text-emerald-400">
            <Check className="h-3.5 w-3.5" /> {savedMsg}
          </p>
        )}
      </section>

      {/* Audio Settings */}
      <section className="rounded-3xl border border-white/8 bg-[#0b0b12] p-6 space-y-5">
        <div className="flex items-center gap-2 text-white font-semibold text-sm">
          <Sliders className="h-4 w-4 text-violet-400" />
          Audio Settings
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(['standard', 'high', 'lossless'] as AudioQuality[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void updateProfile({ audio_quality: q })}
              className={`rounded-xl border px-4 py-3 text-left transition ${
                user.audio_quality === q
                  ? 'border-violet-500/60 bg-violet-500/15 text-white'
                  : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
              }`}
            >
              <p className="text-xs font-semibold capitalize">{q}</p>
              <p className="mt-0.5 text-[10px] text-zinc-500">
                {q === 'standard' ? '128 kbps' : q === 'high' ? '320 kbps' : 'Original WAV/FLAC'}
              </p>
            </button>
          ))}
        </div>

        <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
          <span>Autoplay next track in queue</span>
          <input
            type="checkbox"
            checked={user.autoplay}
            onChange={(e) => void updateProfile({ autoplay: e.target.checked })}
            className="h-4 w-4 accent-violet-600"
          />
        </label>
      </section>

      {/* Theme Settings */}
      <section className="rounded-3xl border border-white/8 bg-[#0b0b12] p-6 space-y-4">
        <div className="flex items-center gap-2 text-white font-semibold text-sm">
          <Palette className="h-4 w-4 text-violet-400" />
          AMOLED Accent Theme
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {THEMES.map((t) => {
            const active = user.accent_theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void updateProfile({ accent_theme: t.id })}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-medium transition ${
                  active
                    ? 'border-white/30 bg-white/[0.08] text-white'
                    : 'border-white/8 bg-white/[0.02] text-zinc-400 hover:text-white'
                }`}
              >
                <span className="h-4 w-4 rounded-full shrink-0" style={{ backgroundColor: t.swatch }} />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* App Updates & Live Sync */}
      <section className="rounded-3xl border border-white/8 bg-[#0b0b12] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-white font-semibold text-sm">
              <Radio className="h-4 w-4 text-violet-400" />
              Live Updates & Sync
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Build: <code className="text-zinc-200">{currentVersion}</code> • Realtime:{' '}
              <span
                className={
                  realtimeStatus === 'connected'
                    ? 'text-emerald-400'
                    : realtimeStatus === 'connecting'
                    ? 'text-amber-300'
                    : 'text-zinc-400'
                }
              >
                {realtimeStatus === 'connected'
                  ? 'Live Connected'
                  : realtimeStatus === 'connecting'
                  ? 'Connecting...'
                  : 'Local Preview'}
              </span>
            </p>
            {lastCheckedAt && (
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Last checked: {new Date(lastCheckedAt).toLocaleTimeString()}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {updateAvailable ? (
              <button
                type="button"
                onClick={() => void applyUpdate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Install Update {latestVersion ? `(${latestVersion})` : ''}
              </button>
            ) : (
              <button
                type="button"
                disabled={isChecking}
                onClick={async () => {
                  const found = await checkForUpdates();
                  setUpdateCheckMsg(
                    found
                      ? 'New update detected and ready to apply.'
                      : 'You are on the latest available VYBORA version.'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                {isChecking ? 'Checking...' : 'Check for Updates'}
              </button>
            )}
          </div>
        </div>
        {updateCheckMsg && <p className="text-xs text-violet-300">{updateCheckMsg}</p>}
      </section>

      {/* Logout */}
      <button
        type="button"
        onClick={() => void signOut()}
        className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-xs font-semibold text-red-200 hover:bg-red-500/20 transition"
      >
        <LogOut className="h-4 w-4" />
        Sign Out of VYBORA
      </button>
    </div>
  );
};
