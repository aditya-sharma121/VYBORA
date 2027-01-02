import React, { useState } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { formatFileSize } from '@/lib/apMusicApi';
import { formatTime } from '@/lib/utils';

interface FullPlayerModalProps {
  open: boolean;
  onClose: () => void;
}

export const FullPlayerModal: React.FC<FullPlayerModalProps> = ({ open, onClose }) => {
  const {
    currentSong,
    queue,
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    error,
    playSong,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    removeFromQueue,
    clearQueue,
    clearError,
  } = usePlayer();
  const { isFavorite, toggleFavorite } = useLibrary();
  const [showQueue, setShowQueue] = useState(false);

  if (!open || !currentSong) return null;

  const fav = isFavorite(currentSong.id);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#050508] overflow-y-auto">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-[420px] w-[420px] rounded-full bg-violet-600/25 blur-[150px]" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-fuchsia-600/15 blur-[140px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-5 sm:px-8 py-5">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.09] transition"
        >
          <ChevronDown className="h-4 w-4" />
          Back
        </button>

        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300/80">
            Now Playing
          </p>
          <p className="text-xs text-zinc-400">{currentSong.album_title}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowQueue((s) => !s)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
            showQueue
              ? 'border-violet-500/50 bg-violet-500/20 text-violet-200'
              : 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]'
          }`}
        >
          <ListMusic className="h-4 w-4" />
          Queue ({queue.length})
        </button>
      </header>

      {/* Main Content */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col lg:flex-row items-center justify-center gap-10 px-6 pb-10">
        {/* Artwork & Controls */}
        <div className="flex w-full max-w-md flex-col items-center">
          <div className="relative aspect-square w-64 sm:w-80 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-[0_24px_80px_rgba(124,58,237,0.32)]">
            {currentSong.artwork_url && (
              <img
                src={currentSong.artwork_url}
                alt={currentSong.title}
                decoding="async"
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  isPlaying ? 'scale-105' : 'scale-100'
                }`}
              />
            )}
          </div>

          <div className="mt-7 flex w-full items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                className="truncate text-2xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {currentSong.title}
              </h2>
              <p className="mt-1 truncate text-sm text-zinc-400">{currentSong.artist_name}</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleFavorite(currentSong.id)}
              aria-label="Toggle favorite"
              className={`mt-1 p-2 rounded-full border transition ${
                fav
                  ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                  : 'border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              <Heart className={`h-5 w-5 ${fav ? 'fill-current' : ''}`} />
            </button>
          </div>

          {error && (
            <div className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              <span>{error}</span>
              <button type="button" onClick={clearError}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Seek bar */}
          <div className="mt-6 w-full">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek position"
              className="vyb-range w-full"
            />
            <div className="mt-1.5 flex justify-between text-xs tabular-nums text-zinc-400">
              <span>{formatTime(currentTime)}</span>
              <span>
                -{formatTime(Math.max(0, duration - currentTime))} / {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Playback buttons */}
          <div className="mt-5 flex w-full items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={`p-2 transition ${shuffle ? 'text-violet-400' : 'text-zinc-400 hover:text-white'}`}
            >
              <Shuffle className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => void prevTrack()}
              aria-label="Previous"
              className="p-2 text-zinc-200 hover:text-white transition"
            >
              <SkipBack className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-16 w-16 items-center justify-center rounded-full vyb-accent-gradient text-white shadow-[0_0_36px_var(--vyb-accent-glow)] hover:scale-105 active:scale-95 transition"
            >
              {isLoadingAudio ? (
                <span className="h-6 w-6 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void nextTrack()}
              aria-label="Next"
              className="p-2 text-zinc-200 hover:text-white transition"
            >
              <SkipForward className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label="Repeat"
              className={`p-2 transition ${repeat !== 'off' ? 'text-violet-400' : 'text-zinc-400 hover:text-white'}`}
            >
              {repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
            </button>
          </div>

          {/* Volume */}
          <div className="mt-6 flex w-full items-center gap-3">
            <button type="button" onClick={toggleMute} className="text-zinc-400 hover:text-white">
              {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume control"
              className="vyb-range flex-1"
            />
          </div>

          {/* Source & File / License Info */}
          <div className="mt-6 flex w-full items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-zinc-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="truncate">
              {currentSong.source === 'ap-server' ? (
                <>
                  <strong className="text-zinc-200">AP Music Server</strong>
                  {currentSong.file_name ? ` • ${currentSong.file_name}` : ''}
                  {currentSong.file_size ? ` • ${formatFileSize(currentSong.file_size)}` : ''}
                </>
              ) : (
                <>
                  <strong className="text-zinc-200">{currentSong.license_type}</strong> •{' '}
                  {currentSong.license_source}
                </>
              )}
            </span>
          </div>
        </div>

        {/* Queue Panel */}
        {showQueue && (
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0b0b12]/90 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-semibold text-white">Up Next Queue</h3>
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  className="text-xs text-zinc-400 hover:text-red-300 transition"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto pr-1">
              {queue.map((song) => {
                const active = song.id === currentSong.id;
                return (
                  <div
                    key={song.id}
                    className={`flex items-center gap-3 rounded-xl px-2.5 py-2 transition ${
                      active ? 'bg-violet-500/15 border border-violet-500/30' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void playSong(song)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {song.artwork_url && (
                        <img src={song.artwork_url} alt="" loading="lazy" decoding="async" className="h-9 w-9 rounded-lg object-cover" />
                      )}
                      <div className="min-w-0">
                        <p className={`truncate text-xs font-semibold ${active ? 'text-violet-300' : 'text-white'}`}>
                          {song.title}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">{song.artist_name}</p>
                      </div>
                    </button>
                    {!active && (
                      <button
                        type="button"
                        onClick={() => removeFromQueue(song.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-300 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
