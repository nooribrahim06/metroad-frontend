import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const { METROAD_MAP_API_PROXY, METROAD_API_PROXY } = loadEnv(mode, process.cwd(), 'METROAD_');
  return {
    plugins: [react()],
    server: {
      proxy: {
        ...(METROAD_MAP_API_PROXY
          ? { '/api/v1/map': { target: METROAD_MAP_API_PROXY, changeOrigin: true } }
          : {}),
        '/api': {
          target: METROAD_API_PROXY || 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
    test: {
      // Concurrent jsdom suites compete for CPU during map and page rendering.
      minWorkers: 1,
      maxWorkers: 2,
      environment: 'jsdom',
      setupFiles: ['./src/tests/setup.js'],
      css: true,
    },
  };
});
