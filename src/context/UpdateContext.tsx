import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import {
  clearVyboraShellCaches,
  fetchRemoteVersion,
  getCurrentAppVersion,
  getLiveAppOrigin,
  isNewerVersionAvailable,
} from '@/lib/appUpdater';

type UpdateSource = 'service-worker' | 'vercel-version' | null;

interface UpdateContextValue {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  isChecking: boolean;
  isUpdating: boolean;
  lastCheckedAt: string | null;
  updateSource: UpdateSource;
  liveOrigin: string | null;
  dismissed: boolean;
  checkForUpdates: () => Promise<boolean>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
}

const UPDATE_POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const UpdateContext = createContext<UpdateContextValue | null>(null);

export const UpdateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isPlaying } = usePlayer();
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const currentVersion = getCurrentAppVersion();
  const liveOrigin = getLiveAppOrigin();

  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [updateSource, setUpdateSource] = useState<UpdateSource>(null);
  const [dismissed, setDismissed] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  const applyUpdate = useCallback(async () => {
    if (reloadingRef.current) return;
    reloadingRef.current = true;
    setIsUpdating(true);

    try {
      const reg = registrationRef.current;
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        await new Promise((resolve) => setTimeout(resolve, 400));
      } else {
        await clearVyboraShellCaches();
      }
    } finally {
      window.location.reload();
    }
  }, []);

  const checkForUpdates = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || import.meta.env.DEV) return false;
    setIsChecking(true);
    let found = false;

    try {
      // 1. Trigger Service Worker update check (PWA / Browser)
      if ('serviceWorker' in navigator) {
        const reg =
          registrationRef.current ?? (await navigator.serviceWorker.getRegistration());
        if (reg) {
          registrationRef.current = reg;
          await reg.update().catch(() => undefined);
          if (reg.waiting) {
            setUpdateAvailable(true);
            setUpdateSource('service-worker');
            found = true;
          }
        }
      }

      // 2. Check Vercel / remote version.json manifest (Desktop PWA + Capacitor live URL)
      const manifest = await fetchRemoteVersion();
      setLastCheckedAt(new Date().toISOString());

      if (manifest && isNewerVersionAvailable(currentVersion, manifest.version)) {
        setLatestVersion(manifest.version);
        setUpdateAvailable(true);
        setUpdateSource((prev) => prev ?? 'vercel-version');
        setDismissed(false);
        found = true;
      }
    } finally {
      setIsChecking(false);
    }

    return found;
  }, [currentVersion]);

  // Register Service Worker & listen for waiting/controllerchange events
  useEffect(() => {
    if (typeof window === 'undefined' || import.meta.env.DEV) return;
    if (!('serviceWorker' in navigator)) return;

    let mounted = true;

    const onControllerChange = () => {
      if (!reloadingRef.current && !isPlayingRef.current) {
        reloadingRef.current = true;
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        if (!mounted) return;
        registrationRef.current = reg;

        if (reg.waiting) {
          setUpdateAvailable(true);
          setUpdateSource('service-worker');
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
              setUpdateSource('service-worker');
              setDismissed(false);
            }
          });
        });
      })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Periodic & focus-based deployment checks
  useEffect(() => {
    if (typeof window === 'undefined' || import.meta.env.DEV) return;

    const initialTimer = setTimeout(() => {
      void checkForUpdates();
    }, 3500);

    const interval = setInterval(() => {
      void checkForUpdates();
    }, UPDATE_POLL_INTERVAL_MS);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [checkForUpdates]);

  // Safe auto-refresh: apply automatically ONLY when audio is NOT actively playing
  useEffect(() => {
    if (!updateAvailable || isPlaying || isUpdating) return;
    const timer = setTimeout(() => {
      if (!isPlayingRef.current) {
        void applyUpdate();
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [applyUpdate, isPlaying, isUpdating, updateAvailable]);

  const dismissBanner = useCallback(() => setDismissed(true), []);

  return (
    <UpdateContext.Provider
      value={{
        currentVersion,
        latestVersion,
        updateAvailable,
        isChecking,
        isUpdating,
        lastCheckedAt,
        updateSource,
        liveOrigin,
        dismissed,
        checkForUpdates,
        applyUpdate,
        dismissBanner,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
};

export function useAppUpdate(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) throw new Error('useAppUpdate must be used inside UpdateProvider');
  return ctx;
}
