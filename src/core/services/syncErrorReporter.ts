export type SyncNotifyFn = (
  type: 'info' | 'success' | 'warning' | 'error',
  title: string,
  message: string
) => void;

/**
 * Registra fallos de sincronización/persistencia de forma estructurada (cero fallos silenciosos).
 * Si se provee `notify` y `userMessage`, alerta al usuario en pantalla.
 */
export function reportSyncError(
  context: string,
  err: unknown,
  notify?: SyncNotifyFn,
  userMessage?: string
): void {
  const detail = err instanceof Error ? err.message : String(err || 'Error desconocido');
  console.error(`[SyncError:${context}]`, err);
  if (notify && userMessage) {
    notify('warning', 'Error de sincronización', `${userMessage} (${detail})`);
  }
}
