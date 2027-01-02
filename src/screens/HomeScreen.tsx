import React from 'react';
import { Disc3, Play, RefreshCw, Server, ShieldCheck, Sparkles, Users, WifiOff } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { useAuth } from '@/context/AuthContext';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { useServer } from '@/context/ServerContext';
import { getGreeting } from '@/lib/utils';
import type { AppScreen } from '@/types/music';

interface HomeScreenProps {
  onNavigate: (screen: AppScreen) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { songs, albums, artists, playlists, recentlyPlayed, refreshLibrary, isLoading } = useLibrary();
  const { playSong } = usePlayer();
  const { isConfigured: isApConfigured, connectionStatus: apStatus, serverUrl, testConnection } = useServer();

  const recentSongs = recentlyPlayed
    .map((entry) => songs.find((s) => s.id === entry.song_id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const greeting = getGreeting();
  const displayName = user?.display_name?.split(' ')[0] || 'Friend';

  return (
    <div className="space-y-8 animate-vyb-fade pb-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-[#170e2e] via-[#0b0814] to-[#050508] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-violet-600/25 blur-[100px]" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200">
              <Sparkles className="h-3 w-3" />
              VYBORA Private Circle
            </div>
            <h1
              className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {greeting}, {displayName}.
            </h1>
            <p className="mt-2 max-w-lg text-sm text-zinc-300/80">
              Feel Every Beat. Stream your community’s licensed CC0 tracks, original uploads, and shared playlists in pure AMOLED clarity.
            </p>
          </div>

          {songs.length > 0 && (
            <button
              type="button"
              onClick={() => void playSong(songs[0], songs)}
              className="inline-flex items-center justify-center gap-2 rounded-full vyb-accent-gradient px-6 py-3 text-sm font-semibold text-white shadow-[0_0_28px_var(--vyb-accent-glow)] hover:brightness-110 active:scale-95 transition shrink-0"
            >
              <Play className="h-4 w-4 fill-current" />
              Play All ({songs.length})
            </button>
          )}
        </div>
      </section>

      {/* AP Music Server Connection Banner (when configured offline) */}
      {isApConfigured && apStatus === 'offline' && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-100">
          <div className="flex items-center gap-3">
            <WifiOff className="h-5 w-5 text-red-400 shrink-0" />
            <div>
              <p className="font-semibold text-white">AP Music Server Offline</p>
              <p className="text-red-200/80">
                Unable to reach <code className="rounded bg-black/30 px-1">{serverUrl}</code>. Auto-reconnecting every 5s.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void testConnection().then((r) => { if (r.ok) void refreshLibrary(); })}
              className="rounded-xl bg-white/10 px-3 py-2 font-semibold text-white hover:bg-white/20 transition"
            >
              Retry Now
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="rounded-xl border border-white/15 px-3 py-2 font-semibold text-zinc-200 hover:bg-white/10 transition"
            >
              Server Settings
            </button>
          </div>
        </section>
      )}

      {/* Quick Access Playlists */}
      <section>
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Quick Access Playlists
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('playlists')}
            className="text-xs font-medium text-violet-300 hover:text-violet-200 transition"
          >
            Manage
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {playlists.slice(0, 6).map((pl) => {
            const firstSong = songs.find((s) => s.id === pl.song_ids[0]);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  if (firstSong) {
                    const plSongs = pl.song_ids
                      .map((id) => songs.find((s) => s.id === id))
                      .filter((s): s is NonNullable<typeof s> => Boolean(s));
                    void playSong(firstSong, plSongs);
                  } else {
                    onNavigate('playlists');
                  }
                }}
                className="group flex items-center gap-3.5 rounded-2xl border border-white/8 bg-[#0b0b12] p-2.5 text-left hover:bg-[#12111d] hover:border-violet-500/35 transition"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  {pl.cover_url && (
                    <img src={pl.cover_url} alt={pl.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white group-hover:text-violet-300 transition">
                    {pl.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                    {pl.is_shared && <Users className="h-3 w-3 text-violet-400" />}
                    {pl.song_ids.length} tracks • {pl.is_shared ? 'Shared' : 'Private'}
                  </p>
                </div>
                <span className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600/90 text-white opacity-0 group-hover:opacity-100 transition shadow-lg">
                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recently Played */}
      {recentSongs.length > 0 && (
        <section>
          <h2 className="mb-3.5 text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Recently Played
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {recentSongs.slice(0, 5).map((song) => (
              <button
                key={song.id}
                type="button"
                onClick={() => void playSong(song, songs)}
                className="group rounded-2xl border border-white/8 bg-[#0b0b12] p-3 text-left hover:bg-[#12111d] hover:border-violet-500/35 transition"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
                  {song.artwork_url && (
                    <img src={song.artwork_url} alt={song.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  )}
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition shadow-xl">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold text-white">{song.title}</p>
                <p className="truncate text-xs text-zinc-400">{song.artist_name}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Albums */}
      <section>
        <h2 className="mb-3.5 text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Featured Albums
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {albums.map((album) => {
            const albumSongs = songs.filter((s) => s.album_id === album.id);
            return (
              <div
                key={album.id}
                onClick={() => {
                  if (albumSongs.length > 0) void playSong(albumSongs[0], albumSongs);
                }}
                className="group cursor-pointer flex items-center gap-4 rounded-2xl border border-white/8 bg-[#0b0b12] p-3.5 hover:bg-[#12111d] hover:border-violet-500/30 transition"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  {album.artwork_url ? (
                    <img src={album.artwork_url} alt={album.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    <Disc3 className="m-auto h-8 w-8 text-violet-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-white group-hover:text-violet-300 transition">
                    {album.title}
                  </p>
                  <p className="truncate text-xs text-zinc-400">{album.artist_name}</p>
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    {album.release_year ?? '2026'} • {album.genre} • {albumSongs.length} tracks
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recommended / Server Tracks */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            {isApConfigured ? 'AP Music Server Tracks' : 'Recommended Licensed Tracks'}
          </h2>
          <div className="flex items-center gap-3">
            {isApConfigured ? (
              <button
                type="button"
                onClick={() => void refreshLibrary()}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition"
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400/90">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% CC0 / Licensed Audio
              </span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {songs.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <Server className="mx-auto h-8 w-8 text-violet-400/70" />
              <p className="text-sm font-semibold text-white">
                {isApConfigured
                  ? 'No songs found on AP Music Server yet'
                  : 'No tracks available'}
              </p>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                {isApConfigured
                  ? 'Audio files placed in /sdcard/Download are uploaded automatically by AP Auto Music Sync every 5 seconds, or you can refresh manually.'
                  : 'Connect AP Music Server in Profile -> Server Settings or add tracks.'}
              </p>
            </div>
          ) : (
            songs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={songs} />
            ))
          )}
        </div>
      </section>

      {/* Popular Artists */}
      <section>
        <h2 className="mb-3.5 text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Popular Artists
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {artists.map((artist) => (
            <div
              key={artist.id}
              className="flex flex-col items-center rounded-2xl border border-white/8 bg-[#0b0b12] p-4 text-center hover:border-violet-500/30 transition"
            >
              <div className="h-20 w-20 overflow-hidden rounded-full border border-violet-500/30 bg-zinc-900">
                {artist.avatar_url && (
                  <img src={artist.avatar_url} alt={artist.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                )}
              </div>
              <p className="mt-3 text-sm font-semibold text-white">{artist.name}</p>
              <p className="mt-1 line-clamp-2 text-[11px] text-zinc-400">{artist.bio}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
