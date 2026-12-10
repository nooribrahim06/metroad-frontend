import { createServer } from 'vite';

process.env.VITE_ENABLE_MOCKS = 'false';
process.env.VITE_MAP_PREVIEW = 'false';
process.env.VITE_API_BASE_URL = '/api';
process.env.DEVATLAS_API_PROXY ||= 'http://127.0.0.1:3001';
process.env.VITE_AUTH_SIGN_IN_URL = '/login';
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.DEVATLAS_LIVE_PORT || 5180), strictPort: true } });
await server.listen(); server.printUrls();
