export const fixtureMocksEnabled = import.meta.env.DEV
  && import.meta.env.VITE_ENABLE_MOCKS === 'true'
  && import.meta.env.VITE_MOCK_DATA === 'fixture';
