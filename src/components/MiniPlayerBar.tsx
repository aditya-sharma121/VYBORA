import React from 'react';
import {
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { formatTime } from '@/lib/utils';

interface MiniPlayerBarProps {
  onOpenFullPlayer: () => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({ onOpenFullPlayer }) => {
  const {
    currentSong,
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();
  const { isFavorite, toggleFavorite } = useLibrary();

  if (!currentSong) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const fav = isFavorite(currentSong.id);

  return (
    <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-30 border-t border-white/10 vyb-glass px-3 sm:px-5 py-2.5">
      {/* Slim interactive progress line on top for mobile */}
      <div className="absolute -top-[2px] left-0 right-0 h-[2px] bg-white/10 md:hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-400 transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-3">
        {/* Track Info */}
        <button
          type="button"
          onClick={onOpenFullPlayer}
          className="flex min-w-0 flex-1 md:flex-none md:w-72 items-center gap-3 text-left group"
        >
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-lg">
            {currentSong.artwork_url && (
              <img
                src={currentSong.artwork_url}
                alt={currentSong.title}
                decoding="async"
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white group-hover:text-violet-300 transition">
              {currentSong.title}
            </p>
            <p className="truncate text-xs text-zinc-400">{currentSong.artist_name}</p>
          </div>
        </button>

        {/* Center Controls (desktop) */}
        <div className="hidden md:flex flex-1 max-w-xl flex-col items-center gap-1">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              className={`transition ${shuffle ? 'text-violet-400' : 'text-zinc-400 hover:text-white'}`}
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void prevTrack()}
              aria-label="Previous track"
              className="text-zinc-300 hover:text-white transition"
            >
              <SkipBack className="h-5 w-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow-[0_0_20px_rgba(139,92,246,0.35)] hover:scale-105 active:scale-95 transition"
            >
              {isLoadingAudio ? (
                <span className="h-4 w-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void nextTrack()}
              aria-label="Next track"
              className="text-zinc-300 hover:text-white transition"
            >
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label="Cycle repeat mode"
              className={`transition ${repeat !== 'off' ? 'text-violet-400' : 'text-zinc-400 hover:text-white'}`}
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5 text-[11px] tabular-nums text-zinc-400">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek track"
              className="vyb-range flex-1"
            />
            <span className="w-9">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => void toggleFavorite(currentSong.id)}
            aria-label="Toggle favorite"
            className={`hidden sm:inline-flex p-1.5 transition ${
              fav ? 'text-violet-400' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
          </button>

          {/* Compact mobile play/next */}
          <div className="flex md:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black"
            >
              {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => void nextTrack()}
              aria-label="Next track"
              className="p-2 text-zinc-300"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 w-28">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-zinc-400 hover:text-white transition"
            >
              {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="vyb-range flex-1"
            />
          </div>

          <button
            type="button"
            onClick={onOpenFullPlayer}
            aria-label="Open full player"
            className="hidden sm:inline-flex p-1.5 text-zinc-400 hover:text-white transition"
          >
            <ListMusic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenFullPlayer}
            aria-label="Expand player"
            className="hidden sm:inline-flex p-1.5 text-zinc-400 hover:text-white transition"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
