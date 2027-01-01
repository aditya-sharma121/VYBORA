import { describe, expect, it } from 'vitest';
import { formatTime, getGreeting, shuffleArray } from '@/lib/utils';
import {
  isValidHttpOrMediaUrl,
  sanitizeFilename,
  validateEmail,
  validatePassword,
  validatePlaylistName,
} from '@/lib/validation';
import { SEED_SONGS } from '@/data/seedCatalogue';
import { VyboraMedia, isNativeAndroidMediaAvailable } from '@/native/mediaPlayerBridge';
import {
  getUpdateCheckUrl,
  isNewerVersionAvailable,
  fetchRemoteVersion,
} from '@/lib/appUpdater';

describe('VYBORA utility functions', () => {
  it('formats track durations accurately', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(185.9)).toBe('3:05');
    expect(formatTime(-10)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
  });

  it('returns time-appropriate greetings', () => {
    expect(getGreeting(new Date('2026-01-01T08:00:00'))).toBe('Good morning');
    expect(getGreeting(new Date('2026-01-01T14:00:00'))).toBe('Good afternoon');
    expect(getGreeting(new Date('2026-01-01T19:00:00'))).toBe('Good evening');
  });

  it('shuffles array while keeping the active song first', () => {
    const ids = SEED_SONGS.map((s) => s.id);
    const shuffled = shuffleArray(ids, ids[2]);
    expect(shuffled[0]).toBe(ids[2]);
    expect(shuffled).toHaveLength(ids.length);
    expect(new Set(shuffled).size).toBe(ids.length);
  });
});

describe('VYBORA input validation', () => {
  it('validates email addresses', () => {
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('not-an-email')).not.toBeNull();
    expect(validateEmail('friend@vybora.app')).toBeNull();
  });

  it('validates passwords', () => {
    expect(validatePassword('short')).not.toBeNull();
    expect(validatePassword('strongpassword123')).toBeNull();
  });

  it('validates playlist names', () => {
    expect(validatePlaylistName('   ')).not.toBeNull();
    expect(validatePlaylistName('Late Night Mix')).toBeNull();
  });

  it('validates media URLs and sanitizes filenames', () => {
    expect(isValidHttpOrMediaUrl('https://cdn.example.com/song.mp3')).toBe(true);
    expect(isValidHttpOrMediaUrl('blob:http://localhost:5173/123')).toBe(true);
    expect(isValidHttpOrMediaUrl('javascript:alert(1)')).toBe(false);
    expect(sanitizeFilename('my song (final)!.mp3')).toBe('my_song__final__.mp3');
  });
});

describe('VYBORA seed catalogue licensing', () => {
  it('contains only properly licensed built-in tracks with attribution', () => {
    const allowedLicenses = ['CC0', 'CC-BY', 'CC-BY-SA', 'Royalty-Free', 'Original', 'Authorized'];
    expect(SEED_SONGS.length).toBeGreaterThanOrEqual(4);
    for (const song of SEED_SONGS) {
      expect(allowedLicenses).toContain(song.license_type);
      expect(song.license_source.length).toBeGreaterThan(0);
      expect(song.attribution.length).toBeGreaterThan(0);
      expect(song.duration_seconds).toBeGreaterThan(0);
    }
  });
});

describe('VYBORA Capacitor Android bridge', () => {
  it('reports non-native in web/jsdom environment and exposes VyboraMedia plugin proxy', () => {
    expect(isNativeAndroidMediaAvailable()).toBe(false);
    expect(VyboraMedia).toBeDefined();
  });
});

describe('VYBORA automatic updater', () => {
  it('detects newer deployment versions accurately', () => {
    expect(isNewerVersionAvailable('20270101120000-abc1234', '20270101120500-def5678')).toBe(true);
    expect(isNewerVersionAvailable('20270101120000-abc1234', '20270101120000-abc1234')).toBe(false);
    expect(isNewerVersionAvailable('dev', '20270101120500-def5678')).toBe(false);
    expect(isNewerVersionAvailable('20270101120000-abc1234', null)).toBe(false);
  });

  it('builds a cache-busted version.json URL and parses remote manifest', async () => {
    const url = getUpdateCheckUrl('https://vybora.vercel.app');
    expect(url).toMatch(/^https:\/\/vybora\.vercel\.app\/version\.json\?t=\d+$/);

    const mockFetch = async () =>
      new Response(
        JSON.stringify({ app: 'VYBORA', version: '20270101120500-def5678', builtAt: '2027-01-01T12:05:00Z' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const manifest = await fetchRemoteVersion(mockFetch as typeof fetch, 'https://vybora.vercel.app');
    expect(manifest?.version).toBe('20270101120500-def5678');
  });
});
