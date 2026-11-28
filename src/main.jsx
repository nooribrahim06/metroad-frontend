import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/global.css';

async function startApp() {
  if (import.meta.env.VITE_ENABLE_MOCKS === 'true'
    || (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS !== 'false')) {
    const { worker } = await import('./mocks/browser');
    await worker.start({
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
      onUnhandledRequest: 'bypass',
      quiet: true,
    });
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

startApp().catch(() => {
  // Do not silently fall back to live requests when the requested mock mode fails.
  createRoot(document.getElementById('root')).render(
    <main className="page-container page">
      <h1>We could not start the preview</h1>
      <p>Reload the page to try again. If the problem continues, check the local development setup.</p>
      <button type="button" className="button button--primary" onClick={() => window.location.reload()}>
        Reload page
      </button>
    </main>,
  );
});
