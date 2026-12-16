import { createServer } from 'vite';

// Preview always uses local MSW data; production and normal dev settings are unchanged.
process.env.VITE_ENABLE_MOCKS = 'true';
process.env.VITE_MAP_PREVIEW = 'true';
process.env.VITE_API_BASE_URL = '/api';
const port = Number(process.env.DEVATLAS_PREVIEW_PORT || 5179);
const server = await createServer({ server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
server.printUrls();
