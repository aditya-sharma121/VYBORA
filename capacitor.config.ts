import type { CapacitorConfig } from '@capacitor/cli';

/**
 * When CAPACITOR_SERVER_URL (or VITE_LIVE_APP_URL) is set to your deployed
 * Vercel HTTPS URL during `npx cap sync android`, the Android APK loads the live
 * web bundle directly from Vercel so UI & feature updates arrive automatically
 * without rebuilding or downloading a new APK.
 */
const liveServerUrl =
  process.env.CAPACITOR_SERVER_URL?.trim() ||
  process.env.VITE_LIVE_APP_URL?.trim() ||
  '';

const parsedHost = (() => {
  if (!liveServerUrl) return null;
  try {
    return new URL(liveServerUrl).hostname;
  } catch {
    return null;
  }
})();

const config: CapacitorConfig = {
  appId: 'app.vybora.music',
  appName: 'VYBORA',
  webDir: 'dist',
  backgroundColor: '#050508',
  server: {
    androidScheme: 'https',
    cleartext: false,
    ...(liveServerUrl ? { url: liveServerUrl, errorPath: 'offline.html' } : {}),
    ...(parsedHost ? { allowNavigation: [parsedHost] } : {}),
  },
  android: {
    backgroundColor: '#050508',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#050508',
      showSpinner: false,
    },
  },
};

export default config;
