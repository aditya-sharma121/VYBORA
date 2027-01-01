import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function createBuildVersion(): { version: string; builtAt: string } {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const sha = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '').slice(0, 7);
  const version = sha ? `${stamp}-${sha}` : `${stamp}-${Math.random().toString(36).slice(2, 7)}`;
  return { version, builtAt: now.toISOString() };
}

const buildMeta = createBuildVersion();

function vyboraAutoUpdatePlugin(): Plugin {
  return {
    name: 'vybora-auto-update-manifest',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            app: 'VYBORA',
            version: buildMeta.version,
            builtAt: buildMeta.builtAt,
          },
          null,
          2
        ),
      });
    },
    closeBundle() {
      const distSwPath = path.resolve(__dirname, 'dist', 'sw.js');
      if (fs.existsSync(distSwPath)) {
        const content = fs.readFileSync(distSwPath, 'utf8');
        const stamped = content.replace(/__VYBORA_BUILD_VERSION__/g, buildMeta.version);
        fs.writeFileSync(distSwPath, stamped, 'utf8');
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vyboraAutoUpdatePlugin()],
  define: {
    __VYBORA_BUILD_VERSION__: JSON.stringify(buildMeta.version),
    __VYBORA_BUILT_AT__: JSON.stringify(buildMeta.builtAt),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
