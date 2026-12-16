import { createServer } from 'vite';

process.env.VITE_ENABLE_MOCKS = 'false';
process.env.VITE_MAP_PREVIEW = 'false';
process.env.VITE_API_BASE_URL = '/api';
process.env.DEVATLAS_API_PROXY ||= 'http://127.0.0.1:3000';
process.env.VITE_MAP_RECOMMENDATIONS_ENABLED = 'true';
process.env.VITE_MAP_REVIEW_QUEUE_ENABLED = 'true';
process.env.VITE_MAP_MANAGEMENT_ENABLED = 'false';
process.env.VITE_JOB_RECOMMENDATIONS_ENABLED = 'false';
process.env.VITE_AUTH_SIGN_IN_URL = '/sign-in';
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.DEVATLAS_LIVE_PORT || 5180), strictPort: true } });
await server.listen(); server.printUrls();
