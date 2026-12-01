import React from 'react';
import { CloudCheck, CloudUpload, WifiOff } from 'lucide-react';
import { useFirestoreSyncStatus } from '../../core/services/firebaseClient';

interface FirestoreSyncPillProps {
  compact?: boolean;
  className?: string;
}

/**
 * Cápsula de estado de sincronización y caché offline en tiempo real (Dark Charcoal Flat-Translucent).
 * Cero bordes, cero sombras, contraste AAA en modo oscuro.
 */
export const FirestoreSyncPill: React.FC<FirestoreSyncPillProps> = ({
  compact = false,
  className = '',
}) => {
  const { isOnline, hasPendingWrites, fromCache } = useFirestoreSyncStatus();

  const isOffline = !isOnline || fromCache;
  const isSyncing = !isOffline && hasPendingWrites;

  if (isOffline) {
    return (
      <span
        role="status"
        aria-live="polite"
        title="Sin conexión con el servidor o leyendo desde caché local IndexedDB. Los cambios se sincronizarán al recuperar red."
        className={`inline-flex items-center gap-1.5 rounded-full bg-[rgba(245,158,11,0.28)] text-[#FCD34D] font-semibold whitespace-nowrap shrink-0 border-none shadow-none ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${className}`}
      >
        <WifiOff size={compact ? 12 : 13} className="shrink-0" />
        <span>Guardado localmente (Offline)</span>
      </span>
    );
  }

  if (isSyncing) {
    return (
      <span
        role="status"
        aria-live="polite"
        title="Enviando cambios pendientes a Cloud Firestore..."
        className={`inline-flex items-center gap-1.5 rounded-full bg-[rgba(245,158,11,0.24)] text-[#FCD34D] font-semibold whitespace-nowrap shrink-0 border-none shadow-none ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${className}`}
      >
        <CloudUpload size={compact ? 12 : 13} className="shrink-0 animate-pulse" />
        <span>Sincronizando cambios...</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      title="Todos los datos están sincronizados con Cloud Firestore"
      className={`inline-flex items-center gap-1.5 rounded-full bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] font-semibold whitespace-nowrap shrink-0 border-none shadow-none ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${className}`}
    >
      <CloudCheck size={compact ? 12 : 13} className="shrink-0" />
      <span>Sincronizado</span>
    </span>
  );
};
