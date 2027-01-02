import type { Song } from '@/types/music';

export const AP_UPLOAD_MAX_BYTES = 100 * 1024 * 1024; // 100 MB
export const AP_SUPPORTED_AUDIO_EXTENSIONS = /\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i;
export const AP_SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'audio/opus',
];

export interface ApServerStatus {
  status: string;
  totalSongs: number;
  latencyMs?: number;
  version?: string;
}

export interface RawApSong {
  id: string | number;
  title?: string;
  name?: string;
  filename?: string;
  fileName?: string;
  artist?: string;
  album?: string;
  duration?: number;
  duration_seconds?: number;
  durationSeconds?: number;
  artwork?: string | null;
  artworkUrl?: string | null;
  artwork_url?: string | null;
  cover?: string | null;
  coverUrl?: string | null;
  hasArtwork?: boolean;
  mimeType?: string;
  mime_type?: string;
  size?: number;
  fileSize?: number;
  file_size?: number;
  bitrate?: number;
  genre?: string;
  createdAt?: string;
  created_at?: string;
  uploadedAt?: string;
}

export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const hasAnyScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const withScheme = hasAnyScheme ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isValidServerUrl(input: string): boolean {
  return normalizeServerUrl(input).length > 0;
}

export function isLocalhostUrl(url: string): boolean {
  try {
    const parsed = new URL(normalizeServerUrl(url));
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function validateApUploadFile(file: File): string | null {
  if (file.size > AP_UPLOAD_MAX_BYTES) {
    return 'File exceeds the AP Music Server 100 MB upload limit.';
  }
  const extOk = AP_SUPPORTED_AUDIO_EXTENSIONS.test(file.name);
  const mimeOk = AP_SUPPORTED_AUDIO_MIME_TYPES.includes(file.type.toLowerCase());
  if (!extOk && !mimeOk) {
    return 'Unsupported format. Supported: MP3, M4A, AAC, WAV, FLAC, OGG, OPUS.';
  }
  return null;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function fetchWithTimeoutRetry(
  url: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; retries?: number; fetchImpl?: typeof fetch; signal?: AbortSignal } = {}
): Promise<Response> {
  const { timeoutMs = 8000, retries = 1, fetchImpl = fetch, signal } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener('abort', abortFromCaller, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timer);
      signal?.removeEventListener('abort', abortFromCaller);
      if (response.status >= 500 && attempt < retries && !signal?.aborted) {
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abortFromCaller);
      lastError = err;
      if (signal?.aborted) throw err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
  }

  if (lastError instanceof Error && lastError.name === 'AbortError') {
    throw new Error('Request to AP Music Server timed out.');
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to reach AP Music Server.');
}

export function getServerStreamUrl(baseUrl: string, songId: string | number): string {
  const normalized = normalizeServerUrl(baseUrl);
  if (!normalized) return '';
  return `${normalized}/api/stream/${encodeURIComponent(String(songId))}`;
}

export function resolveApArtworkUrl(raw: RawApSong, baseUrl: string): string | null {
  const normalized = normalizeServerUrl(baseUrl);
  const candidate =
    raw.artworkUrl ?? raw.artwork_url ?? raw.artwork ?? raw.coverUrl ?? raw.cover ?? null;

  if (candidate && typeof candidate === 'string' && candidate.trim().length > 0) {
    const trimmed = candidate.trim();
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
      return trimmed;
    }
    if (normalized) {
      return `${normalized}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
    }
  }

  if (raw.hasArtwork && normalized) {
    return `${normalized}/api/artwork/${encodeURIComponent(String(raw.id))}`;
  }

  return null;
}

export function mapApSongToVyboraSong(raw: RawApSong, baseUrl: string): Song {
  const idStr = String(raw.id);
  const fileName = raw.filename ?? raw.fileName;
  const fallbackTitle = fileName
    ? fileName.replace(/\.[^.]+$/, '')
    : `Track ${idStr}`;

  const rawTitle = (raw.title ?? raw.name ?? '').trim();
  const title = rawTitle.length > 0 ? rawTitle : fallbackTitle;
  const artistName = (raw.artist ?? '').trim() || 'Unknown Artist';
  const albumTitle = (raw.album ?? '').trim() || 'Unknown Album';
  const duration = Number(raw.duration_seconds ?? raw.durationSeconds ?? raw.duration ?? 0);

  return {
    id: `ap-${idStr}`,
    title,
    artist_id: `ap-artist-${artistName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'unknown'}`,
    artist_name: artistName,
    album_id: `ap-album-${albumTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'unknown'}`,
    album_title: albumTitle,
    artwork_url: resolveApArtworkUrl(raw, baseUrl),
    audio_url: getServerStreamUrl(baseUrl, idStr),
    duration_seconds: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0,
    genre: (raw.genre ?? '').trim() || 'Local Server',
    license_type: 'Authorized',
    license_source: 'AP Music Server',
    attribution: fileName ? `File: ${fileName}` : 'Streamed from AP Music Server',
    play_count: 0,
    uploaded_by: null,
    created_at: raw.created_at ?? raw.createdAt ?? raw.uploadedAt ?? new Date().toISOString(),
    source: 'ap-server',
    file_name: fileName,
    file_size: Number(raw.file_size ?? raw.fileSize ?? raw.size ?? 0) || undefined,
    mime_type: raw.mime_type ?? raw.mimeType,
    bitrate: Number(raw.bitrate ?? 0) || undefined,
  };
}

function extractSongsPayload(payload: unknown): RawApSong[] {
  if (Array.isArray(payload)) return payload as RawApSong[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.songs)) return obj.songs as RawApSong[];
    if (Array.isArray(obj.items)) return obj.items as RawApSong[];
    if (Array.isArray(obj.data)) return obj.data as RawApSong[];
  }
  return [];
}

export async function getServerStatus(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch
): Promise<ApServerStatus> {
  const normalized = normalizeServerUrl(baseUrl);
  if (!normalized) throw new Error('Invalid AP Music Server URL.');

  const startedAt = Date.now();
  const res = await fetchWithTimeoutRetry(
    `${normalized}/api/status`,
    { method: 'GET', cache: 'no-store' },
    { timeoutMs: 5000, retries: 0, fetchImpl }
  );

  if (!res.ok) {
    throw new Error(`Server returned HTTP ${res.status} on /api/status.`);
  }

  const data = (await res.json()) as Partial<ApServerStatus>;
  return {
    status: data.status ?? 'online',
    totalSongs: Number(data.totalSongs ?? 0),
    latencyMs: Date.now() - startedAt,
    version: data.version,
  };
}

export async function fetchServerSongs(
  baseUrl: string,
  options: { limit?: number; offset?: number; fetchImpl?: typeof fetch } = {}
): Promise<Song[]> {
  const normalized = normalizeServerUrl(baseUrl);
  if (!normalized) throw new Error('Invalid AP Music Server URL.');

  const params = new URLSearchParams();
  if (typeof options.limit === 'number') params.set('limit', String(options.limit));
  if (typeof options.offset === 'number') params.set('offset', String(options.offset));
  const query = params.toString();
  const endpoint = query ? `${normalized}/api/songs?${query}` : `${normalized}/api/songs`;

  const res = await fetchWithTimeoutRetry(
    endpoint,
    { method: 'GET', cache: 'no-store' },
    { timeoutMs: 15000, retries: 0, fetchImpl: options.fetchImpl }
  );

  if (!res.ok) {
    throw new Error(`Failed to load songs (HTTP ${res.status}).`);
  }

  const payload: unknown = await res.json();
  return extractSongsPayload(payload).map((raw) => mapApSongToVyboraSong(raw, normalized));
}

export async function searchServerSongs(
  baseUrl: string,
  query: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<Song[]> {
  const normalized = normalizeServerUrl(baseUrl);
  if (!normalized) throw new Error('Invalid AP Music Server URL.');

  const trimmed = query.trim();
  const endpoint = trimmed
    ? `${normalized}/api/songs?q=${encodeURIComponent(trimmed)}`
    : `${normalized}/api/songs`;

  const res = await fetchWithTimeoutRetry(
    endpoint,
    { method: 'GET', cache: 'no-store' },
    { timeoutMs: 8000, retries: 0, fetchImpl, signal }
  );

  if (!res.ok) {
    throw new Error(`Search failed (HTTP ${res.status}).`);
  }

  const payload: unknown = await res.json();
  return extractSongsPayload(payload).map((raw) => mapApSongToVyboraSong(raw, normalized));
}

export async function uploadToApServer(
  baseUrl: string,
  file: File,
  fetchImpl: typeof fetch = fetch
): Promise<{ song: Song | null; message?: string }> {
  const normalized = normalizeServerUrl(baseUrl);
  if (!normalized) throw new Error('Invalid AP Music Server URL.');

  const validationError = validateApUploadFile(file);
  if (validationError) throw new Error(validationError);

  const formData = new FormData();
  formData.append('file', file);

  const res = await fetchWithTimeoutRetry(
    `${normalized}/api/upload`,
    {
      method: 'POST',
      body: formData,
    },
    { timeoutMs: 120000, retries: 0, fetchImpl }
  );

  if (!res.ok) {
    let errText = `Upload failed (HTTP ${res.status}).`;
    try {
      const errBody = (await res.json()) as { error?: string; message?: string };
      if (errBody.error || errBody.message) {
        errText = errBody.error ?? errBody.message ?? errText;
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(errText);
  }

  const payload = (await res.json()) as { song?: RawApSong; id?: string | number; message?: string };
  if (payload.song) {
    return { song: mapApSongToVyboraSong(payload.song, normalized), message: payload.message };
  }
  if (payload.id !== undefined) {
    return {
      song: mapApSongToVyboraSong({ id: payload.id, filename: file.name }, normalized),
      message: payload.message,
    };
  }
  return { song: null, message: payload.message ?? 'Uploaded to AP Music Server.' };
}
