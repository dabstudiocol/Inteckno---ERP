import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, Trash2, X, ShieldAlert, CheckCircle2, Lock } from 'lucide-react';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  message?: string;
  itemName?: string;
  requireConfirmWord?: boolean; // Default true: requires typing 'BORRAR'
  confirmWord?: string; // Default 'BORRAR'
  confirmText?: string;
  cancelText?: string;
  holdDurationMs?: number; // Default 2200ms (2.2 seconds hold-to-delete)
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  isLoading?: boolean;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title,
  description,
  message,
  itemName,
  requireConfirmWord = true,
  confirmWord = 'BORRAR',
  confirmText = 'Eliminar permanentemente',
  cancelText = 'Cancelar',
  holdDurationMs = 2200,
  onConfirm,
  onCancel,
  onClose,
  isLoading = false,
}) => {
  const handleCancel = onCancel || onClose || (() => {});
  const resolvedDescription =
    message ||
    description ||
    'Esta acción no se puede deshacer. Se eliminará el registro de forma permanente de la base de datos y de la nube.';

  const [typedWord, setTypedWord] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0); // 0 to 100
  const [isHolding, setIsHolding] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const triggeredRef = useRef<boolean>(false);

  const stopHold = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
    setIsHolding(false);
    if (!triggeredRef.current) {
      setHoldProgress(0);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTypedWord('');
      setAcknowledged(false);
      setHoldProgress(0);
      setIsHolding(false);
      triggeredRef.current = false;
    } else {
      stopHold();
    }
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [isOpen, stopHold]);

  const isWordMatch =
    !requireConfirmWord || typedWord.trim().toUpperCase() === confirmWord.toUpperCase();
  const isReadyToHold = isWordMatch && acknowledged && !isLoading;

  const startHold = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      if (!isReadyToHold || triggeredRef.current) return;

      setIsHolding(true);
      startTimeRef.current = performance.now();

      const tick = (now: number) => {
        if (!startTimeRef.current) return;
        const elapsed = now - startTimeRef.current;
        const pct = Math.min(100, Math.round((elapsed / holdDurationMs) * 100));
        setHoldProgress(pct);

        if (elapsed >= holdDurationMs) {
          triggeredRef.current = true;
          setIsHolding(false);
          setHoldProgress(100);
          onConfirm();
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [isReadyToHold, holdDurationMs, onConfirm]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn font-sans"
      onClick={handleCancel}
    >
      <div
        className="bg-[#21252B] rounded-3xl w-full max-w-md overflow-hidden animate-scaleIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con advertencia de seguridad */}
        <div className="p-5 flex items-start gap-3.5 bg-[#282C34]">
          <div className="p-2.5 rounded-2xl bg-[rgba(239,68,68,0.20)] text-[#FCA5A5] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#7F1D1D] text-[#FEE2E2]">
                PROTOCOLO DE SEGURIDAD CRÍTICA
              </span>
            </div>
            <h3 className="text-base font-bold text-[#FFFFFF] leading-snug line-clamp-2 mt-1.5">
              {title}
            </h3>
            {itemName && (
              <p className="text-xs font-mono font-bold text-[#FCA5A5] truncate mt-0.5">
                «{itemName}»
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1.5 rounded-xl text-[#D1D5DB] hover:text-[#FFFFFF] hover:bg-[#323842] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido / Triple Validación */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-[#D1D5DB] leading-relaxed">
            {resolvedDescription}
          </p>

          {/* PASO 1: Escribir palabra BORRAR */}
          {requireConfirmWord && (
            <div className="space-y-2 p-3.5 rounded-2xl bg-[#282C34]">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-[#F3F4F6] block">
                  1. Escribe{' '}
                  <span className="font-mono font-bold text-[#FCA5A5] bg-[rgba(239,68,68,0.22)] px-1.5 py-0.5 rounded-md">
                    {confirmWord}
                  </span>{' '}
                  para desbloquear:
                </label>
                {isWordMatch && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#6EE7B7] bg-[rgba(16,185,129,0.20)] px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" /> Validado
                  </span>
                )}
              </div>
              <input
                type="text"
                value={typedWord}
                onChange={(e) => setTypedWord(e.target.value)}
                placeholder={`Escribe ${confirmWord} aquí...`}
                className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl bg-[#1B1E24] text-[#FFFFFF] placeholder:text-[#9CA3AF] focus:outline-none uppercase tracking-widest"
                autoFocus
              />
            </div>
          )}

          {/* PASO 2: Casilla de Confirmación Consciente */}
          <label
            className={`flex items-start gap-3 p-3.5 rounded-2xl transition-all select-none bg-[#282C34] ${
              isWordMatch
                ? 'hover:bg-[#2F343E] cursor-pointer'
                : 'opacity-65 cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!isWordMatch}
              checked={acknowledged}
              onChange={(e) => {
                setAcknowledged(e.target.checked);
                if (!e.target.checked) {
                  stopHold();
                }
              }}
              className="mt-0.5 w-4 h-4 rounded accent-[#EF4444] cursor-pointer shrink-0"
            />
            <div className="text-[11px] leading-snug text-[#D1D5DB]">
              <span className="font-semibold text-[#FCA5A5] block">
                2. Confirmación de eliminación irreversible
              </span>
              <span>
                Comprendo que este registro y sus vínculos asociados serán eliminados de forma permanente del ERP y de la nube.
              </span>
            </div>
          </label>

          {/* PASO 3: Instrucción de Mantener Presionado + Barra de Progreso Visual */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#F3F4F6] flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-[#FCA5A5]" />
                <span>3. Mantén presionado el botón rojo durante 2 segundos:</span>
              </span>
              <span className="font-mono font-bold text-[#FFFFFF]">
                {holdProgress}%
              </span>
            </div>

            {/* Barra de carga independiente de alta visibilidad */}
            <div className="w-full h-2.5 rounded-full bg-[#282C34] overflow-hidden">
              <div
                className="h-full bg-[#EF4444] transition-none rounded-full"
                style={{ width: `${holdProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Acciones: Cancelar + Botón Hold-to-Delete con Carga Interna */}
        <div className="p-4 bg-[#21252B] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              stopHold();
              handleCancel();
            }}
            disabled={isLoading}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold rounded-2xl text-[#F3F4F6] bg-[#323842] hover:bg-[#3E4552] transition-colors text-center cursor-pointer"
          >
            {cancelText}
          </button>

          <button
            type="button"
            disabled={!isReadyToHold}
            onMouseDown={startHold}
            onMouseUp={stopHold}
            onMouseLeave={stopHold}
            onTouchStart={startHold}
            onTouchEnd={stopHold}
            onTouchCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative overflow-hidden w-full sm:w-auto min-w-[215px] px-5 py-2.5 text-xs rounded-2xl flex items-center justify-center gap-2 transition-all select-none ${
              isReadyToHold
                ? 'bg-[#DC2626] hover:bg-[#EF4444] text-[#FFFFFF] font-bold cursor-pointer active:scale-[0.99]'
                : 'bg-[#2C313A] text-[#CBD5E1] font-semibold cursor-not-allowed'
            }`}
          >
            {/* Relleno animado de carga mientras se mantiene presionado */}
            {holdProgress > 0 && (
              <span
                className="absolute inset-y-0 left-0 bg-[#991B1B]/60 pointer-events-none transition-none"
                style={{ width: `${holdProgress}%` }}
              />
            )}

            <span className="relative z-10 flex items-center justify-center gap-1.5">
              {!isReadyToHold ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Completa los pasos 1 y 2</span>
                </>
              ) : isLoading || holdProgress >= 100 ? (
                <>
                  <Trash2 className="w-3.5 h-3.5 animate-bounce" />
                  <span>¡Eliminando registro!</span>
                </>
              ) : isHolding ? (
                <>
                  <Trash2 className="w-3.5 h-3.5 animate-pulse" />
                  <span>Mantén presionado... {holdProgress}%</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Mantener presionado: {confirmText}</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
