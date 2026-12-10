import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/global.css';

async function startApp() {
  let PreviewControls;
  if (import.meta.env.VITE_ENABLE_MOCKS === 'true') {
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
    if (import.meta.env.DEV && import.meta.env.VITE_MOCK_DATA === 'fixture') {
      PreviewControls = (await import('./mocks/fixture/FixtureControls')).FixtureControls;
    } else if (import.meta.env.DEV && import.meta.env.VITE_MAP_PREVIEW === 'true') {
      const [{ initializeMapPreview }, { MapPreviewControls }] = await Promise.all([
        import('./mocks/mapPreviewSession'), import('./mocks/MapPreviewControls'),
      ]);
      initializeMapPreview();
      PreviewControls = MapPreviewControls;
    }
  }

  if (import.meta.env.VITE_ENABLE_MOCKS !== 'true' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const mocks = registrations.filter(registration => /\/mockServiceWorker\.js(?:\?|$)/.test(registration.active?.scriptURL || ''));
      if (mocks.length) {
        navigator.serviceWorker.controller?.postMessage('MOCK_DEACTIVATE');
        await Promise.all(mocks.map(registration => registration.unregister()));
      }
    } catch { /* Browsers that disable service workers can still use the live API. */ }
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      {PreviewControls && <PreviewControls />}
      <App />
    </StrictMode>,
  );
}

startApp();
