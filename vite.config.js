import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const { DEVATLAS_MAP_API_PROXY } = loadEnv(mode, process.cwd(), 'DEVATLAS_MAP_API_PROXY');
  return {
    plugins: [react()],
    server: DEVATLAS_MAP_API_PROXY ? {
      proxy: { '/api/v1/map': { target: DEVATLAS_MAP_API_PROXY, changeOrigin: true } },
    } : undefined,
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/tests/setup.js'],
      css: true,
    },
  };
});
