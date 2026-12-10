import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/global.css';

async function startApp() {
  let PreviewControls;
  if (import.meta.env.VITE_ENABLE_MOCKS === 'true') {
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
    if (import.meta.env.DEV && import.meta.env.VITE_MAP_PREVIEW === 'true') {
      const [{ initializeMapPreview }, { MapPreviewControls }] = await Promise.all([
        import('./mocks/mapPreviewSession'), import('./mocks/MapPreviewControls'),
      ]);
      initializeMapPreview();
      PreviewControls = MapPreviewControls;
    }
  } else {
    const { restoreBackendSession } = await import('./shared/auth/backendAuth');
    await restoreBackendSession();
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      {PreviewControls && <PreviewControls />}
      <App />
    </StrictMode>,
  );
}

startApp();
