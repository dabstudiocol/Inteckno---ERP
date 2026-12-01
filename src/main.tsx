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

// Desregistrar Service Workers antiguos para evitar bundles congelados en caché
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => {
        registration.unregister().catch(() => {});
      });
    })
    .catch(() => {});
}
