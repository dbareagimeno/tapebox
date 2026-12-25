import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_NAVIDROME_URL || process.env.VITE_NAVIDROME_URL || 'http://localhost:4533';

  return {
    plugins: [react(), tailwindcss()],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    server: {
      port: 5173,
      host: true,
      proxy: {
        '/rest': { target, changeOrigin: true },
        '/auth': { target, changeOrigin: true },
        '/api': { target, changeOrigin: true },
        '/app': { target, changeOrigin: true },
        '/sso': { target, changeOrigin: true },
      },
    },
  };
});
