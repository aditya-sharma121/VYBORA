import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLibrary } from '@/context/LibraryContext';
import { getOrCreateSynthTrackUrl } from '@/lib/synthAudio';
import { shuffleArray } from '@/lib/utils';
import { VyboraMedia, blobUrlToBase64, isNativeAndroidMediaAvailable } from '@/native/mediaPlayerBridge';
import type { RepeatMode, Song } from '@/types/music';

interface PlayerContextValue {
  currentSong: Song | null;
  queue: Song[];
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;
  playSong: (song: Song, newQueue?: Song[]) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (song: Song) => void;
  playNextInQueue: (song: Song) => void;
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  clearError: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function resolveAudioUrl(song: Song): string {
  if (song.audio_url && song.audio_url.trim().length > 0) {
    return song.audio_url;
  }
  if (song.synth_preset) {
    return getOrCreateSynthTrackUrl(song.synth_preset);
  }
  return '';
}

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { recordPlay } = useLibrary();

  // Guaranteed single HTML5 Audio instance across the entire app lifecycle
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastRecordedRef = useRef<string | null>(null);
  const originalQueueRef = useRef<Song[]>([]);

  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef({ currentSong, queue, repeat, shuffle, isMuted, volume, currentTime });
  stateRef.current = { currentSong, queue, repeat, shuffle, isMuted, volume, currentTime };

  const getAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'none';
      audio.volume = volume;
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [volume]);

  const updateMediaSession = useCallback((song: Song, playing: boolean, pos = 0, dur = 0) => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist_name,
        album: song.album_title,
        artwork: song.artwork_url
          ? [{ src: song.artwork_url, sizes: '512x512', type: 'image/png' }]
          : [],
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      if (dur > 0 && 'setPositionState' in navigator.mediaSession) {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: 1,
          position: Math.min(pos, dur),
        });
      }
    } catch {
      // Ignore unsupported MediaMetadata implementations
    }
  }, []);

  const playSongInternal = useCallback(
    async (song: Song) => {
      setError(null);
      setIsLoadingAudio(true);
      setCurrentSong(song);
      setCurrentTime(0);
      setDuration(song.duration_seconds || 0);

      const url = resolveAudioUrl(song);
      if (!url) {
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setError('This track does not have a valid licensed audio file attached.');
        return;
      }

      if (lastRecordedRef.current !== song.id) {
        lastRecordedRef.current = song.id;
        void recordPlay(song.id);
      }

      if (isNativeAndroidMediaAvailable()) {
        try {
          const isBlobUrl = url.startsWith('blob:');
          const audioBase64 = isBlobUrl ? await blobUrlToBase64(url) : undefined;
          await VyboraMedia.playTrack({
            id: song.id,
            title: song.title,
            artist: song.artist_name,
            album: song.album_title,
            artworkUrl: song.artwork_url ?? undefined,
            audioUrl: isBlobUrl ? '' : url,
            audioBase64,
            durationSeconds: song.duration_seconds,
          });
          setIsPlaying(true);
          setIsLoadingAudio(false);
          return;
        } catch (nativeErr) {
          if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
            // Fall back to HTML5 Audio if native plugin call rejects
          } else {
            setIsPlaying(false);
            setIsLoadingAudio(false);
            setError(
              nativeErr instanceof Error ? nativeErr.message : 'Native playback failed.'
            );
            return;
          }
        }
      }

      const audio = getAudio();
      try {
        audio.src = url;
        audio.volume = stateRef.current.isMuted ? 0 : stateRef.current.volume;
        // play() starts the request directly; avoid a separate load() round trip on slow mobile networks.
        await audio.play();
        setIsPlaying(true);
        updateMediaSession(song, true, 0, song.duration_seconds || 0);
      } catch (err) {
        setIsPlaying(false);
        setError(
          err instanceof Error
            ? `Unable to play "${song.title}": ${err.message}`
            : 'Playback failed. Check audio file format or permissions.'
        );
      } finally {
        setIsLoadingAudio(false);
      }
    },
    [getAudio, recordPlay, updateMediaSession]
  );

  const playSong = useCallback(
    async (song: Song, newQueue?: Song[]) => {
      if (newQueue && newQueue.length > 0) {
        originalQueueRef.current = newQueue;
        setQueue(stateRef.current.shuffle ? shuffleArray(newQueue, song) : newQueue);
      } else if (!stateRef.current.queue.some((s) => s.id === song.id)) {
        const updated = [...stateRef.current.queue, song];
        originalQueueRef.current = updated;
        setQueue(updated);
      }
      await playSongInternal(song);
    },
    [playSongInternal]
  );

  const nextTrack = useCallback(async () => {
    const { currentSong: active, queue: q, repeat: rep } = stateRef.current;
    if (!q.length) return;
    const idx = active ? q.findIndex((s) => s.id === active.id) : -1;
    if (rep === 'one' && active) {
      await playSongInternal(active);
      return;
    }
    const nextIdx = idx + 1;
    if (nextIdx < q.length) {
      await playSongInternal(q[nextIdx]);
    } else if (rep === 'all') {
      await playSongInternal(q[0]);
    } else {
      if (isNativeAndroidMediaAvailable()) {
        void VyboraMedia.stop();
      }
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
    }
  }, [playSongInternal]);

  const prevTrack = useCallback(async () => {
    const { currentSong: active, queue: q, repeat: rep, currentTime: activePos } = stateRef.current;
    if (activePos > 3) {
      if (isNativeAndroidMediaAvailable()) {
        void VyboraMedia.seekTo({ positionMs: 0 });
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      return;
    }
    if (!q.length) return;
    const idx = active ? q.findIndex((s) => s.id === active.id) : 0;
    const prevIdx = idx - 1;
    if (prevIdx >= 0) {
      await playSongInternal(q[prevIdx]);
    } else if (rep === 'all') {
      await playSongInternal(q[q.length - 1]);
    } else if (active) {
      await playSongInternal(active);
    }
  }, [playSongInternal]);

  const togglePlay = useCallback(async () => {
    const active = stateRef.current.currentSong;
    if (!active) {
      if (stateRef.current.queue.length > 0) {
        await playSongInternal(stateRef.current.queue[0]);
      }
      return;
    }

    if (isNativeAndroidMediaAvailable()) {
      if (isPlaying) {
        await VyboraMedia.pause();
        setIsPlaying(false);
      } else {
        await VyboraMedia.resume();
        setIsPlaying(true);
      }
      return;
    }

    const audio = getAudio();
    if (!audio.src) {
      await playSongInternal(active);
      return;
    }
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        updateMediaSession(active, true, audio.currentTime, audio.duration || duration);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to resume playback.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
      updateMediaSession(active, false, audio.currentTime, audio.duration || duration);
    }
  }, [duration, getAudio, isPlaying, playSongInternal, updateMediaSession]);

  const seek = useCallback((seconds: number) => {
    const clamped = Math.max(0, Math.min(seconds, duration || seconds));
    setCurrentTime(clamped);
    if (isNativeAndroidMediaAvailable()) {
      void VyboraMedia.seekTo({ positionMs: Math.round(clamped * 1000) });
      return;
    }
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(clamped, audio.duration);
    }
  }, [duration]);

  const setVolume = useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (isNativeAndroidMediaAvailable()) {
      void VyboraMedia.setVolume({ volume: clamped });
    }
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      const targetVol = next ? 0 : stateRef.current.volume || 0.7;
      if (audioRef.current) audioRef.current.volume = targetVol;
      if (isNativeAndroidMediaAvailable()) void VyboraMedia.setVolume({ volume: targetVol });
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      const active = stateRef.current.currentSong;
      const base = originalQueueRef.current.length ? originalQueueRef.current : stateRef.current.queue;
      setQueue(next ? shuffleArray(base, active ?? undefined) : [...base]);
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback((song: Song) => {
    setQueue((prev) => (prev.some((s) => s.id === song.id) ? prev : [...prev, song]));
    if (!originalQueueRef.current.some((s) => s.id === song.id)) {
      originalQueueRef.current = [...originalQueueRef.current, song];
    }
  }, []);

  const playNextInQueue = useCallback((song: Song) => {
    setQueue((prev) => {
      const filtered = prev.filter((s) => s.id !== song.id);
      const activeIdx = stateRef.current.currentSong
        ? filtered.findIndex((s) => s.id === stateRef.current.currentSong?.id)
        : -1;
      filtered.splice(activeIdx + 1, 0, song);
      return filtered;
    });
  }, []);

  const removeFromQueue = useCallback((songId: string) => {
    setQueue((prev) => prev.filter((s) => s.id !== songId));
    originalQueueRef.current = originalQueueRef.current.filter((s) => s.id !== songId);
  }, []);

  const clearQueue = useCallback(() => {
    const active = stateRef.current.currentSong;
    setQueue(active ? [active] : []);
    originalQueueRef.current = active ? [active] : [];
  }, []);

  const clearError = useCallback(() => setError(null), []);

  // Wire single HTML5 Audio event listeners
  useEffect(() => {
    const audio = getAudio();

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        if (stateRef.current.currentSong) {
          updateMediaSession(stateRef.current.currentSong, !audio.paused, audio.currentTime, audio.duration);
        }
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
      setIsLoadingAudio(false);
    };
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsLoadingAudio(true);
    const onCanPlay = () => setIsLoadingAudio(false);
    const onStalled = () => setIsLoadingAudio(true);
    const onEnded = () => {
      if (stateRef.current.repeat === 'one') {
        audio.currentTime = 0;
        void audio.play();
      } else {
        void nextTrack();
      }
    };
    const onError = () => {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setError('Audio stream failed to load. Check AP Music Server connection or audio format.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('playing', onCanPlay);
    audio.addEventListener('stalled', onStalled);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('playing', onCanPlay);
      audio.removeEventListener('stalled', onStalled);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [getAudio, nextTrack, updateMediaSession]);

  // Wire Capacitor Android Media3 native event listeners
  useEffect(() => {
    if (!isNativeAndroidMediaAvailable()) return;

    const handles: Array<{ remove: () => Promise<void> }> = [];
    let disposed = false;

    async function registerNativeListeners() {
      const stateHandle = await VyboraMedia.addListener('playbackState', (data) => {
        if (disposed) return;
        setIsPlaying(data.isPlaying);
        if (Number.isFinite(data.positionMs)) {
          setCurrentTime(data.positionMs / 1000);
        }
        if (Number.isFinite(data.durationMs) && data.durationMs > 0) {
          setDuration(data.durationMs / 1000);
        }
      });

      const endedHandle = await VyboraMedia.addListener('trackEnded', () => {
        if (disposed) return;
        if (stateRef.current.repeat === 'one' && stateRef.current.currentSong) {
          void playSongInternal(stateRef.current.currentSong);
        } else {
          void nextTrack();
        }
      });

      const remoteHandle = await VyboraMedia.addListener('remoteCommand', (data) => {
        if (disposed) return;
        if (data.command === 'next') void nextTrack();
        else if (data.command === 'previous') void prevTrack();
        else if (data.command === 'play') void VyboraMedia.resume();
        else if (data.command === 'pause') void VyboraMedia.pause();
        else if (data.command === 'stop') {
          void VyboraMedia.stop();
          setIsPlaying(false);
        }
      });

      const errHandle = await VyboraMedia.addListener('playbackError', (data) => {
        if (disposed) return;
        setIsPlaying(false);
        setIsLoadingAudio(false);
        setError(data.message || 'Native Android playback error.');
      });

      if (disposed) {
        await Promise.all([
          stateHandle.remove(),
          endedHandle.remove(),
          remoteHandle.remove(),
          errHandle.remove(),
        ]);
      } else {
        handles.push(stateHandle, endedHandle, remoteHandle, errHandle);
      }
    }

    void registerNativeListeners();

    return () => {
      disposed = true;
      for (const handle of handles) {
        void handle.remove();
      }
    };
  }, [nextTrack, playSongInternal, prevTrack]);

  // Wire Media Session API hardware/OS controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => void togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => void togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => void prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => void nextTrack());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seek(details.seekTime);
      });
    } catch {
      // Ignore unsupported action handlers
    }
  }, [nextTrack, prevTrack, seek, togglePlay]);

  // Wire global keyboard shortcuts (ignored inside text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        void nextTrack();
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        void prevTrack();
      } else if (e.code === 'KeyM') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextTrack, prevTrack, toggleMute, togglePlay]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  return (
    <PlayerContext.Provider
      value={{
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
        addToQueue,
        playNextInQueue,
        removeFromQueue,
        clearQueue,
        clearError,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
