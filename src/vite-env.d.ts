/// <reference types="vite/client" />

declare const __VYBORA_BUILD_VERSION__: string;
declare const __VYBORA_BUILT_AT__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_LIVE_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
