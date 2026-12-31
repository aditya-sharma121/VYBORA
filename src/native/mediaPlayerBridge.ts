import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeTrackPayload {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl?: string;
  audioUrl: string;
  audioBase64?: string;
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
  addListener(
    eventName: 'playbackError',
    listener: (data: { message: string }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const VyboraMedia = registerPlugin<VyboraMediaPlugin>('VyboraMedia');

export function isNativeAndroidMediaAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function blobUrlToBase64(blobUrl: string): Promise<string> {
  const response = await fetch(blobUrl);
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export { VyboraMedia };
