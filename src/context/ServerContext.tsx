import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  type ApServerStatus,
  getServerStatus,
  isValidServerUrl,
  normalizeServerUrl,
} from '@/lib/apMusicApi';
import type { ServerConnectionStatus } from '@/types/music';

const SERVER_URL_STORAGE_KEY = 'vybora_ap_server_url_v1';
const AUTO_SYNC_STORAGE_KEY = 'vybora_ap_auto_sync_v1';

interface ServerContextValue {
  serverUrl: string;
  isConfigured: boolean;
  connectionStatus: ServerConnectionStatus;
  totalSongs: number | null;
  latencyMs: number | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  autoSyncEnabled: boolean;
  syncVersion: number;
  setAutoSyncEnabled: (enabled: boolean) => void;
  setServerUrl: (url: string) => Promise<{ ok: boolean; status?: ApServerStatus; error?: string }>;
  disconnectServer: () => void;
  testConnection: (urlOverride?: string) => Promise<{ ok: boolean; status?: ApServerStatus; error?: string }>;
}

const ServerContext = createContext<ServerContextValue | null>(null);

function getInitialServerUrl(): string {
  // A build-time public URL is the shared default for every VYBORA user.
  // Keep the per-device saved URL only as a fallback for manual/local setups.
  const envUrl = import.meta.env.VITE_AP_SERVER_URL?.trim();
  if (envUrl) {
    const normalizedEnvUrl = normalizeServerUrl(envUrl);
    if (normalizedEnvUrl) return normalizedEnvUrl;
  }

  try {
    const saved = localStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (saved) return normalizeServerUrl(saved);
  } catch {
    // ignore storage access issues
  }
  return '';
}

function getInitialAutoSync(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_SYNC_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export const ServerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [serverUrl, setServerUrlState] = useState<string>(getInitialServerUrl);
  const [connectionStatus, setConnectionStatus] = useState<ServerConnectionStatus>(() =>
    getInitialServerUrl() ? 'checking' : 'unconfigured'
  );
  const [totalSongs, setTotalSongs] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncState] = useState<boolean>(getInitialAutoSync);
  const [syncVersion, setSyncVersion] = useState<number>(0);

  const prevTotalRef = useRef<number | null>(null);
  const prevStatusRef = useRef<ServerConnectionStatus>(connectionStatus);
  const connectionStatusRef = useRef<ServerConnectionStatus>(connectionStatus);

  useEffect(() => {
    connectionStatusRef.current = connectionStatus;
  }, [connectionStatus]);

  const testConnection = useCallback(
    async (urlOverride?: string) => {
      const target = normalizeServerUrl(urlOverride ?? serverUrl);
      if (!target) {
        setConnectionStatus('unconfigured');
        setLastError('Enter a valid server URL, e.g. http://192.168.1.100:8080');
        return { ok: false, error: 'Enter a valid server URL.' };
      }

      setConnectionStatus((prev) => (prev === 'online' ? 'online' : 'checking'));
      setLastError(null);
      try {
        const status = await getServerStatus(target);
        setConnectionStatus('online');
        setTotalSongs(status.totalSongs);
        setLatencyMs(status.latencyMs ?? null);
        setLastCheckedAt(new Date().toISOString());

        const reconnected = prevStatusRef.current === 'offline' || prevStatusRef.current === 'checking';
        const songsChanged =
          prevTotalRef.current !== null && prevTotalRef.current !== status.totalSongs;

        if (reconnected || songsChanged) {
          setSyncVersion((v) => v + 1);
        }

        prevTotalRef.current = status.totalSongs;
        prevStatusRef.current = 'online';
        return { ok: true, status };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach AP Music Server.';
        setConnectionStatus('offline');
        setLatencyMs(null);
        setLastCheckedAt(new Date().toISOString());
        setLastError(msg);
        prevStatusRef.current = 'offline';
        return { ok: false, error: msg };
      }
    },
    [serverUrl]
  );

  const setServerUrl = useCallback(
    async (input: string) => {
      const trimmed = input.trim();
      if (!trimmed) {
        try {
          localStorage.removeItem(SERVER_URL_STORAGE_KEY);
        } catch {
          // ignore
        }
        setServerUrlState('');
        setConnectionStatus('unconfigured');
        setTotalSongs(null);
        setLatencyMs(null);
        setLastError(null);
        prevTotalRef.current = null;
        prevStatusRef.current = 'unconfigured';
        return { ok: true };
      }

      if (!isValidServerUrl(trimmed)) {
        const err = 'Invalid URL. Use http://<ip-or-host>:<port>, e.g. http://192.168.1.100:8080';
        setLastError(err);
        return { ok: false, error: err };
      }

      const normalized = normalizeServerUrl(trimmed);
      try {
        localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
      } catch {
        // ignore
      }
      prevTotalRef.current = null;
      setServerUrlState(normalized);
      return testConnection(normalized);
    },
    [testConnection]
  );

  const disconnectServer = useCallback(() => {
    try {
      localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    } catch {
      // ignore
    }
    setServerUrlState('');
    setConnectionStatus('unconfigured');
    setTotalSongs(null);
    setLatencyMs(null);
    setLastError(null);
    prevTotalRef.current = null;
    prevStatusRef.current = 'unconfigured';
  }, []);

  const setAutoSyncEnabled = useCallback((enabled: boolean) => {
    setAutoSyncState(enabled);
    try {
      localStorage.setItem(AUTO_SYNC_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  // Check once on mount/server change, then poll at a restrained interval.
  // Avoid restarting the timer on every connection-status state transition.
  useEffect(() => {
    if (!serverUrl) return;
    void testConnection(serverUrl);

    const interval = setInterval(() => {
      if (autoSyncEnabled || connectionStatusRef.current === 'offline') {
        void testConnection(serverUrl);
      }
    }, 60000);

    const onOnline = () => void testConnection(serverUrl);
    window.addEventListener('online', onOnline);

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
    };
  }, [autoSyncEnabled, serverUrl, testConnection]);

  return (
    <ServerContext.Provider
      value={{
        serverUrl,
        isConfigured: serverUrl.length > 0,
        connectionStatus,
        totalSongs,
        latencyMs,
        lastCheckedAt,
        lastError,
        autoSyncEnabled,
        syncVersion,
        setAutoSyncEnabled,
        setServerUrl,
        disconnectServer,
        testConnection,
      }}
    >
      {children}
    </ServerContext.Provider>
  );
};

export function useServer(): ServerContextValue {
  const ctx = useContext(ServerContext);
  if (!ctx) throw new Error('useServer must be used inside ServerProvider');
  return ctx;
}
