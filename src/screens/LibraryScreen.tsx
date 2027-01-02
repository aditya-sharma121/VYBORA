import React, { useState } from 'react';
import { Clock, Disc3, Flame, Heart, History, Music2, RefreshCw, Users } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { useServer } from '@/context/ServerContext';

type LibraryTab = 'songs' | 'favorites' | 'recent' | 'most-played' | 'history' | 'albums' | 'artists';

export const LibraryScreen: React.FC = () => {
  const {
    songs,
    albums,
    artists,
    favoriteIds,
    recentlyPlayed,
    playHistory,
    mostPlayedSongs,
    isLoading,
    error,
    refreshLibrary,
  } = useLibrary();
  const { playSong } = usePlayer();
  const { isConfigured: isApConfigured, connectionStatus } = useServer();
  const [tab, setTab] = useState<LibraryTab>('songs');

  const favSongs = songs.filter((s) => favoriteIds.includes(s.id));
  const recentSongs = recentlyPlayed
    .map((entry) => songs.find((s) => s.id === entry.song_id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const historySongs = playHistory
    .map((entry) => ({
      entry,
      song: songs.find((s) => s.id === entry.song_id),
    }))
    .filter((item): item is { entry: (typeof playHistory)[number]; song: NonNullable<typeof item.song> } =>
      Boolean(item.song)
    );

  const tabs: Array<{ id: LibraryTab; label: string; icon: React.ReactNode; count: number }> = [
    { id: 'songs', label: 'All Songs', icon: <Music2 className="h-3.5 w-3.5" />, count: songs.length },
    { id: 'favorites', label: 'Favorites', icon: <Heart className="h-3.5 w-3.5" />, count: favSongs.length },
    { id: 'recent', label: 'Recently Played', icon: <Clock className="h-3.5 w-3.5" />, count: recentSongs.length },
    { id: 'most-played', label: 'Most Played', icon: <Flame className="h-3.5 w-3.5" />, count: mostPlayedSongs.length },
    { id: 'history', label: 'Play History', icon: <History className="h-3.5 w-3.5" />, count: historySongs.length },
    { id: 'albums', label: 'Albums', icon: <Disc3 className="h-3.5 w-3.5" />, count: albums.length },
    { id: 'artists', label: 'Artists', icon: <Users className="h-3.5 w-3.5" />, count: artists.length },
  ];

  return (
    <div className="space-y-6 animate-vyb-fade pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Music Library
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {isApConfigured
              ? `Synced from AP Music Server (${connectionStatus}) • Local favorites & history preserved.`
              : 'Your shared licensed catalogue, favorites, and listening history.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshLibrary()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0b0b12] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-violet-500/40 transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Library
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? 'bg-violet-600 text-white shadow-[0_0_18px_var(--vyb-accent-glow)]'
                : 'border border-white/10 bg-[#0b0b12] text-zinc-400 hover:text-white'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">{item.count}</span>
          </button>
        ))}
      </div>

      {tab === 'songs' && (
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {songs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              {isApConfigured
                ? 'No songs returned by AP Music Server yet. Add audio files to /sdcard/Download or upload via Admin.'
                : 'No tracks in library yet.'}
            </div>
          ) : (
            songs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={songs} />
            ))
          )}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {favSongs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Tap the heart icon on any track to save it to your personal favorites.
            </div>
          ) : (
            favSongs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={favSongs} />
            ))
          )}
        </div>
      )}

      {tab === 'recent' && (
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {recentSongs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Songs you listen to will appear here automatically.
            </div>
          ) : (
            recentSongs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={recentSongs} />
            ))
          )}
        </div>
      )}

      {tab === 'most-played' && (
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {mostPlayedSongs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Play songs to track your most played tracks.
            </div>
          ) : (
            mostPlayedSongs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={mostPlayedSongs} />
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
          {historySongs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Your play history will be recorded as you stream songs.
            </div>
          ) : (
            historySongs.map(({ entry, song }, idx) => (
              <SongRow
                key={`${entry.song_id}-${entry.played_at}-${idx}`}
                song={song}
                index={idx}
                queueContext={recentSongs}
              />
            ))
          )}
        </div>
      )}

      {tab === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {albums.map((album) => {
            const albumSongs = songs.filter((s) => s.album_id === album.id);
            return (
              <button
                key={album.id}
                type="button"
                onClick={() => {
                  if (albumSongs.length > 0) void playSong(albumSongs[0], albumSongs);
                }}
                className="rounded-2xl border border-white/8 bg-[#0b0b12] p-3 text-left hover:border-violet-500/30 transition"
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
                  {album.artwork_url && (
                    <img src={album.artwork_url} alt={album.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  )}
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold text-white">{album.title}</p>
                <p className="truncate text-xs text-zinc-400">{album.artist_name}</p>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'artists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {artists.map((artist) => (
            <div
              key={artist.id}
              className="flex flex-col items-center rounded-2xl border border-white/8 bg-[#0b0b12] p-4 text-center"
            >
              {artist.avatar_url && (
                <img
                  src={artist.avatar_url}
                  alt={artist.name}
                  loading="lazy"
                  decoding="async"
                  className="h-20 w-20 rounded-full object-cover border border-violet-500/30"
                />
              )}
              <p className="mt-3 text-sm font-semibold text-white">{artist.name}</p>
              {artist.bio && (
                <p className="mt-1 text-xs text-zinc-400 line-clamp-2">{artist.bio}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
