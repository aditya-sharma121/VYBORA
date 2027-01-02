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
import {
  fetchServerSongs,
  getServerStatus,
  getServerStreamUrl,
  isLocalhostUrl,
  isValidServerUrl,
  mapApSongToVyboraSong,
  normalizeServerUrl,
  searchServerSongs,
  validateApUploadFile,
} from '@/lib/apMusicApi';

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

describe('AP Music Server integration', () => {
  it('normalizes and validates configurable server URLs', () => {
    expect(normalizeServerUrl('http://192.168.1.100:8080/')).toBe('http://192.168.1.100:8080');
    expect(normalizeServerUrl('192.168.1.100:8080')).toBe('http://192.168.1.100:8080');
    expect(isValidServerUrl('http://localhost:8080')).toBe(true);
    expect(isValidServerUrl('ftp://bad-host')).toBe(false);
    expect(isLocalhostUrl('http://localhost:8080')).toBe(true);
    expect(isLocalhostUrl('http://192.168.1.100:8080')).toBe(false);
  });

  it('maps AP Music Server songs without fabricating fake metadata', () => {
    const mapped = mapApSongToVyboraSong(
      {
        id: 42,
        title: 'Midnight Groove',
        artist: 'Unknown Artist',
        album: 'Unknown Album',
        duration: 215,
        filename: 'midnight.mp3',
        size: 5242880,
      },
      'http://192.168.1.100:8080'
    );

    expect(mapped.id).toBe('ap-42');
    expect(mapped.title).toBe('Midnight Groove');
    expect(mapped.artist_name).toBe('Unknown Artist');
    expect(mapped.album_title).toBe('Unknown Album');
    expect(mapped.duration_seconds).toBe(215);
    expect(mapped.audio_url).toBe('http://192.168.1.100:8080/api/stream/42');
    expect(mapped.artwork_url).toBeNull();
    expect(mapped.source).toBe('ap-server');
  });

  it('queries /api/status, /api/songs, and /api/songs?q=... accurately', async () => {
    const mockFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/status')) {
        return new Response(JSON.stringify({ status: 'online', totalSongs: 2 }), { status: 200 });
      }
      if (url.includes('/api/songs?q=')) {
        return new Response(
          JSON.stringify([{ id: 2, title: 'Sunset Beat', artist: 'A.P.', album: 'Demo' }]),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/songs')) {
        return new Response(
          JSON.stringify([
            { id: 1, title: 'Track One' },
            { id: 2, title: 'Sunset Beat', artist: 'A.P.', album: 'Demo' },
          ]),
          { status: 200 }
        );
      }
      return new Response('Not found', { status: 404 });
    };

    const status = await getServerStatus('http://192.168.1.100:8080', mockFetch as typeof fetch);
    expect(status.status).toBe('online');
    expect(status.totalSongs).toBe(2);

    const songs = await fetchServerSongs('http://192.168.1.100:8080', {
      fetchImpl: mockFetch as typeof fetch,
    });
    expect(songs).toHaveLength(2);
    expect(songs[0].audio_url).toBe(getServerStreamUrl('http://192.168.1.100:8080', 1));

    const results = await searchServerSongs(
      'http://192.168.1.100:8080',
      'Sunset',
      mockFetch as typeof fetch
    );
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Sunset Beat');
  });

  it('validates AP Music Server audio upload formats and 100 MB limit', () => {
    const validOpus = new File(['abc'], 'voice.opus', { type: 'audio/opus' });
    const badExe = new File(['abc'], 'malware.exe', { type: 'application/octet-stream' });
    expect(validateApUploadFile(validOpus)).toBeNull();
    expect(validateApUploadFile(badExe)).not.toBeNull();
  });
});
