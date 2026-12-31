import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_NAVIDROME_URL ?? 'http://localhost:4533';
  const requestsTarget = env.VITE_REQUESTS_URL ?? 'http://127.0.0.1:8765';

  return {
    plugins: [react(), tailwindcss()],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'architecture/**/*.test.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/{domain,platform,api,player,state}/**'],
        reporter: ['text-summary', 'html'],
        // The screen is covered by the e2e tests, in real browsers
        thresholds: {
          'src/{domain,player}/**': { statements: 95, branches: 90, functions: 95, lines: 95 },
          statements: 80,
          branches: 75,
        },
      },
    },
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/rest': { target, changeOrigin: true },
        '/auth': { target, changeOrigin: true },
        '/api/v1': { target: requestsTarget, changeOrigin: true },
        '/api': { target, changeOrigin: true },
        '/app': { target, changeOrigin: true },
        '/sso': { target, changeOrigin: true },
      },
    },
  };
});
