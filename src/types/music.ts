export type UserRole = 'user' | 'admin';
export type AudioQuality = 'standard' | 'high' | 'lossless';
export type AccentTheme = 'violet' | 'amethyst' | 'midnight' | 'orchid';
export type LicenseType = 'CC0' | 'CC-BY' | 'CC-BY-SA' | 'Royalty-Free' | 'Original' | 'Authorized';
export type MusicSource = 'ap-server' | 'supabase' | 'seed' | 'local';
export type ServerConnectionStatus = 'unconfigured' | 'checking' | 'online' | 'offline';
export type RepeatMode = 'off' | 'all' | 'one';
export type AppScreen =
  | 'home'
  | 'search'
  | 'library'
  | 'playlists'
  | 'player'
  | 'profile'
  | 'admin';

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  audio_quality: AudioQuality;
  autoplay: boolean;
  crossfade_seconds: number;
  accent_theme: AccentTheme;
  created_at: string;
  updated_at: string;
}

export interface Artist {
  id: string;
  name: string;
  bio: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Album {
  id: string;
  title: string;
  artist_id: string;
  artist_name?: string;
  artwork_url: string | null;
  release_year: number | null;
  genre: string;
  created_at: string;
}

export interface Song {
  id: string;
  title: string;
  artist_id: string;
  artist_name: string;
  album_id: string | null;
  album_title: string;
  artwork_url: string | null;
  audio_url: string;
  storage_path?: string | null;
  duration_seconds: number;
  genre: string;
  license_type: LicenseType;
  license_source: string;
  attribution: string;
  play_count: number;
  uploaded_by: string | null;
  created_at: string;
  /** Optional local procedural audio preset id for built-in CC0 demo tracks */
  synth_preset?: string;
  /** Origin of the track (ap-server, supabase, seed, local) */
  source?: MusicSource;
  /** Original file metadata when served by AP Music Server */
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  bitrate?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  cover_url: string | null;
  owner_id: string;
  owner_name?: string;
  is_shared: boolean;
  song_ids: string[];
  member_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface PlaylistMember {
  id: string;
  playlist_id: string;
  user_id: string;
  role: 'viewer' | 'editor';
  added_at: string;
}

export interface RecentlyPlayedEntry {
  song_id: string;
  played_at: string;
}

export interface AuthState {
  user: Profile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  mode: 'supabase' | 'local-preview';
  error: string | null;
}

export interface UploadTrackInput {
  title: string;
  artist_name: string;
  album_title: string;
  genre: string;
  license_type: LicenseType;
  license_source: string;
  attribution: string;
  audio_file?: File | null;
  artwork_file?: File | null;
  audio_url?: string;
  artwork_url?: string;
  duration_seconds?: number;
}
