import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeTrackPayload {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl?: string;
  audioUrl: string;
  durationSeconds?: number;
}

export interface VyboraMediaPlugin {
  playTrack(options: NativeTrackPayload): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seekTo(options: { positionMs: number }): Promise<void>;
  setVolume(options: { volume: number }): Promise<void>;
  stop(): Promise<void>;
  addListener(
    eventName: 'playbackState',
    listener: (data: { isPlaying: boolean; positionMs: number; durationMs: number }) => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'trackEnded',
    listener: () => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'remoteCommand',
    listener: (data: { command: 'next' | 'previous' | 'play' | 'pause' | 'stop' }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const VyboraMedia = registerPlugin<VyboraMediaPlugin>('VyboraMedia');

export function isNativeAndroidMediaAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export { VyboraMedia };
