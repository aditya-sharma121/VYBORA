import React, { useState } from 'react';
import { Heart, ListPlus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { formatTime } from '@/lib/utils';
import type { Song } from '@/types/music';

interface SongRowProps {
  song: Song;
  index?: number;
  queueContext?: Song[];
  onRemoveFromPlaylist?: () => void;
}

export const SongRow: React.FC<SongRowProps> = ({
  song,
  index,
  queueContext,
  onRemoveFromPlaylist,
}) => {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue } = usePlayer();
  const { isFavorite, toggleFavorite, playlists, addSongToPlaylist } = useLibrary();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = currentSong?.id === song.id;
  const fav = isFavorite(song.id);

  const handlePlayClick = () => {
    if (isActive) void togglePlay();
    else void playSong(song, queueContext);
  };

  return (
    <div
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
        isActive
          ? 'bg-violet-500/12 border border-violet-500/25'
          : 'border border-transparent hover:bg-white/[0.05]'
      }`}
    >
      <button
        type="button"
        onClick={handlePlayClick}
        aria-label={isActive && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg overflow-hidden bg-zinc-900"
      >
        {song.artwork_url ? (
          <img
            src={song.artwork_url}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            width={40}
            height={40}
            className={`h-full w-full object-cover transition ${isActive ? 'brightness-50' : 'group-hover:brightness-50'}`}
          />
        ) : (
          <span className="text-xs font-bold text-violet-300">{song.title.slice(0, 2)}</span>
        )}
        <span
          className={`absolute inset-0 flex items-center justify-center transition ${
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause className="h-4 w-4 fill-white text-white" />
          ) : (
            <Play className="h-4 w-4 fill-white text-white ml-0.5" />
          )}
        </span>
      </button>

      {typeof index === 'number' && (
        <span className="hidden sm:inline-block w-5 text-center text-xs tabular-nums text-zinc-500">
          {index + 1}
        </span>
      )}

      <button type="button" onClick={handlePlayClick} className="min-w-0 flex-1 text-left">
        <p className={`truncate text-sm font-medium ${isActive ? 'text-violet-300' : 'text-zinc-100'}`}>
          {song.title}
        </p>
        <p className="truncate text-xs text-zinc-400">
          {song.artist_name}
          <span className="hidden sm:inline text-zinc-600"> • {song.album_title}</span>
        </p>
      </button>

      <span className="hidden md:inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-zinc-400">
        {song.license_type}
      </span>

      <button
        type="button"
        onClick={() => void toggleFavorite(song.id)}
        aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
        className={`p-1.5 rounded-lg transition ${
          fav ? 'text-violet-400' : 'text-zinc-500 opacity-70 hover:opacity-100 hover:text-zinc-200'
        }`}
      >
        <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Song actions"
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition"
        >
          <Plus className="h-4 w-4" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-9 z-40 w-52 rounded-2xl border border-white/10 bg-[#12111d] p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  addToQueue(song);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.08] transition"
              >
                <ListPlus className="h-3.5 w-3.5 text-violet-400" />
                Add to Queue
              </button>
              {playlists.length > 0 && (
                <div className="mt-1 border-t border-white/10 pt-1">
                  <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Add to Playlist
                  </p>
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        void addSongToPlaylist(pl.id, song.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.08] transition"
                    >
                      <span className="truncate">{pl.name}</span>
                      {pl.song_ids.includes(song.id) && (
                        <span className="text-[10px] text-violet-400">Added</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {onRemoveFromPlaylist && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveFromPlaylist();
                    setMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 border-t border-white/10 rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove from Playlist
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <span className="w-10 text-right text-xs tabular-nums text-zinc-500">
        {formatTime(song.duration_seconds)}
      </span>
    </div>
  );
};
