import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Escucha nativa de Vite para prevenir 'Failed to fetch dynamically imported module'
// cuando se publica un nuevo despliegue en producción mientras un usuario tiene la app abierta.
window.addEventListener('vite:preloadError', (event) => {
  console.warn('[Vite] Dynamic import mismatch detectado tras nuevo despliegue. Recargando versión fresca...');
  const key = 'inteckno_chunk_reload_ts';
  const lastReload = Number(sessionStorage.getItem(key) || 0);
  const now = Date.now();
  // Evitar bucles de recarga infinitos si hay un error persistente de red
  if (now - lastReload > 10000) {
    sessionStorage.setItem(key, String(now));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register Service Worker for PWA Add-to-Home-Screen support
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('[PWA] ServiceWorker registered with scope:', registration.scope);
      })
      .catch((error) => {
        console.error('[PWA] ServiceWorker registration failed:', error);
      });
  });
}
