export interface VersionManifest {
  app: string;
  version: string;
  builtAt: string;
}

export function getCurrentAppVersion(): string {
  return typeof __VYBORA_BUILD_VERSION__ !== 'undefined' ? __VYBORA_BUILD_VERSION__ : 'dev';
}

export function getCurrentBuiltAt(): string {
  return typeof __VYBORA_BUILT_AT__ !== 'undefined' ? __VYBORA_BUILT_AT__ : '';
}

export function getLiveAppOrigin(): string | null {
  const configured = import.meta.env.VITE_LIVE_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin;
  }
  return null;
}

export function getUpdateCheckUrl(origin: string | null = getLiveAppOrigin()): string | null {
  if (!origin) return null;
  return `${origin}/version.json?t=${Date.now()}`;
}

export function isNewerVersionAvailable(currentVersion: string, remoteVersion?: string | null): boolean {
  if (!remoteVersion || !remoteVersion.trim()) return false;
  if (!currentVersion || currentVersion === 'dev') return false;
  return remoteVersion.trim() !== currentVersion.trim();
}

export async function fetchRemoteVersion(
  fetchImpl: typeof fetch = fetch,
  origin: string | null = getLiveAppOrigin()
): Promise<VersionManifest | null> {
  const url = getUpdateCheckUrl(origin);
  if (!url) return null;
  try {
    const response = await fetchImpl(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<VersionManifest>;
    if (!data || typeof data.version !== 'string') return null;
    return {
      app: data.app ?? 'VYBORA',
      version: data.version,
      builtAt: data.builtAt ?? '',
    };
  } catch {
    return null;
  }
}

export async function clearVyboraShellCaches(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('vybora-shell-'))
        .map((key) => caches.delete(key))
    );
  } catch {
    // ignore cache cleanup failures
  }
}
