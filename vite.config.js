import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const { DEVATLAS_MAP_API_PROXY, DEVATLAS_API_PROXY } = loadEnv(mode, process.cwd(), 'DEVATLAS_');
  return {
    plugins: [react()],
    server: {
      proxy: {
        ...(DEVATLAS_MAP_API_PROXY
          ? { '/api/v1/map': { target: DEVATLAS_MAP_API_PROXY, changeOrigin: true } }
          : {}),
        '/api': {
          target: DEVATLAS_API_PROXY || 'http://localhost:3000',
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
