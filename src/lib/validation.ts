export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/aac',
  'audio/webm',
];

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export function validatePlaylistName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Playlist name is required.';
  if (trimmed.length > 100) return 'Playlist name must be 100 characters or less.';
  return null;
}

export function validateAudioFile(file: File): string | null {
  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return 'Audio file exceeds the 50 MB limit.';
  }
  const hasValidExt = /\.(mp3|wav|m4a|ogg|flac|aac|webm)$/i.test(file.name);
  if (!ALLOWED_AUDIO_MIME_TYPES.includes(file.type) && !hasValidExt) {
    return 'Unsupported audio format. Use MP3, WAV, M4A, OGG, FLAC, or AAC.';
  }
  return null;
}

export function validateImageFile(file: File): string | null {
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image file exceeds the 5 MB limit.';
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
    return 'Unsupported image format. Use JPEG, PNG, or WebP.';
  }
  return null;
}

export function isValidHttpOrMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:image/') || trimmed.startsWith('data:audio/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}
