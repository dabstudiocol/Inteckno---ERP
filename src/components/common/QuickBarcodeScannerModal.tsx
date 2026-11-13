import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Zap,
  ZapOff,
  RotateCw,
  X,
  ScanLine,
  ZoomIn,
  ZoomOut,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface QuickBarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
  title?: string;
  subtitle?: string;
}

export const QuickBarcodeScannerModal: React.FC<QuickBarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
  title = 'Lector Óptico de Código de Barras & QR',
  subtitle = 'Apunta la cámara al código de barras o QR',
}) => {
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [hasZoom, setHasZoom] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [maxZoom, setMaxZoom] = useState<number>(1);
  const [minZoom, setMinZoom] = useState<number>(1);
  const [manualCode, setManualCode] = useState<string>('');
  const [detectedBadge, setDetectedBadge] = useState<string | null>(null);

  const scannerInstanceRef = useRef<Html5Qrcode | null>(null);
  const isStoppingRef = useRef<boolean>(false);
  const readerElementId = useRef<string>(`html5-reader-${Math.random().toString(36).substr(2, 6)}`);

  const lastScannedCodeRef = useRef<string>('');
  const lastScanTimestampRef = useRef<number>(0);

  const playBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {}
  };

  const handleDetectedCode = (rawText: string) => {
    if (!rawText) return;
    const clean = rawText.trim();
    if (!clean) return;

    const now = Date.now();
    if (clean === lastScannedCodeRef.current && now - lastScanTimestampRef.current < 2000) {
      return;
    }

    lastScannedCodeRef.current = clean;
    lastScanTimestampRef.current = now;
    playBeep();
    setDetectedBadge(clean);

    setTimeout(() => {
      onScan(clean);
      onClose();
    }, 250);
  };

  const stopCamera = async () => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;

    if (scannerInstanceRef.current) {
      try {
        if (scannerInstanceRef.current.isScanning) {
          await scannerInstanceRef.current.stop();
        }
        scannerInstanceRef.current.clear();
      } catch (e) {
        console.warn('Error al detener scanner:', e);
      }
      scannerInstanceRef.current = null;
    }

    setIsTorchOn(false);
    setHasTorch(false);
    setHasZoom(false);
    isStoppingRef.current = false;
  };

  const startCamera = async () => {
    setCameraError(null);
    await stopCamera();

    const element = document.getElementById(readerElementId.current);
    if (!element) return;

    try {
      const formatsToSupport = [
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.CODE_93,
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.QR_CODE,
        Html5QrcodeSupportedFormats.DATA_MATRIX,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.CODABAR,
      ];

      const html5QrCode = new Html5Qrcode(readerElementId.current, {
        formatsToSupport,
        verbose: false,
      });
      scannerInstanceRef.current = html5QrCode;

      const config = {
        fps: 25,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          // Caja rectangular 1D para captar códigos apaisados
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          return {
            width: Math.min(viewfinderWidth - 20, Math.max(260, Math.floor(minEdge * 0.95))),
            height: Math.min(viewfinderHeight - 20, Math.max(160, Math.floor(minEdge * 0.65))),
          };
        },
        aspectRatio: 1.333333,
      };

      await html5QrCode.start(
        { facingMode: facingMode },
        config,
        (decodedText) => {
          handleDetectedCode(decodedText);
        },
        () => {
          // Error por frame no detectado (normal mientras busca)
        }
      );

      // Inspección de Torch / Zoom
      try {
        const capabilities: any = html5QrCode.getRunningTrackCapabilities?.() || {};
        if (capabilities.torch) {
          setHasTorch(true);
        }
        if (capabilities.zoom) {
          setHasZoom(true);
          setMinZoom(capabilities.zoom.min || 1);
          setMaxZoom(capabilities.zoom.max || 1);
          setZoomLevel(capabilities.zoom.min || 1);
        }
      } catch (capErr) {}
    } catch (err: any) {
      console.warn('Error iniciando html5QrCode:', err);
      setCameraError(err?.message || 'No fue posible abrir la cámara en este dispositivo.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => {
        startCamera();
      }, 150);
      return () => {
        clearTimeout(t);
        stopCamera();
      };
    } else {
      stopCamera();
    }
  }, [isOpen, facingMode]);

  const toggleTorch = async () => {
    if (!scannerInstanceRef.current) return;
    try {
      const newState = !isTorchOn;
      await (scannerInstanceRef.current as any).applyVideoConstraints({
        advanced: [{ torch: newState }],
      });
      setIsTorchOn(newState);
    } catch (e) {
      console.warn('Torch no disponible:', e);
    }
  };

  const applyZoom = async (newZoom: number) => {
    if (!scannerInstanceRef.current) return;
    try {
      const clamped = Math.min(maxZoom, Math.max(minZoom, newZoom));
      await (scannerInstanceRef.current as any).applyVideoConstraints({
        advanced: [{ zoom: clamped }],
      });
      setZoomLevel(clamped);
    } catch (e) {
      console.warn('Zoom no soportado:', e);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleDetectedCode(manualCode.trim());
      setManualCode('');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
        
        {/* Cabecera compacta */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center">
              <ScanLine size={18} />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">{title}</h3>
              <p className="text-[10px] text-slate-400 line-clamp-1">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Visor de Cámara de HTML5-QRCode */}
        <div className="relative bg-black w-full min-h-[320px] max-h-[420px] overflow-hidden flex items-center justify-center">
          <div
            id={readerElementId.current}
            className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover"
          />

          {/* Notificación Flotante de Detección */}
          {detectedBadge && (
            <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4 animate-in zoom-in-95 duration-100 z-30">
              <div className="w-12 h-12 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center mb-2 shadow-lg animate-bounce">
                <Sparkles size={24} />
              </div>
              <span className="text-xs font-bold text-emerald-300">¡Código Detectado!</span>
              <span className="text-base font-black font-mono text-white mt-1 px-3 py-1 rounded-xl bg-black/40 border border-emerald-500/50">
                {detectedBadge}
              </span>
            </div>
          )}

          {/* Controles de Hardware sobre la cámara */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 z-20 shadow-lg">
            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2 rounded-xl transition-all cursor-pointer ${
                  isTorchOn ? 'bg-amber-400 text-slate-950 font-black shadow-md' : 'text-white hover:bg-white/20'
                }`}
                title={isTorchOn ? 'Apagar Linterna' : 'Encender Linterna'}
              >
                {isTorchOn ? <ZapOff size={16} /> : <Zap size={16} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="p-2 rounded-xl text-white hover:bg-white/20 transition-all cursor-pointer"
              title="Girar Cámara"
            >
              <RotateCw size={16} />
            </button>

            {hasZoom && maxZoom > minZoom && (
              <div className="flex items-center gap-1 pl-1 border-l border-white/20">
                <button
                  type="button"
                  onClick={() => applyZoom(zoomLevel - 0.5)}
                  disabled={zoomLevel <= minZoom}
                  className="p-1.5 rounded-lg text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="text-[10px] font-mono text-white font-bold px-1">
                  {zoomLevel.toFixed(1)}x
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(zoomLevel + 0.5)}
                  disabled={zoomLevel >= maxZoom}
                  className="p-1.5 rounded-lg text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn size={14} />
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="absolute inset-0 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center gap-2 text-white z-20">
              <AlertCircle size={32} className="text-amber-400" />
              <p className="text-xs font-bold text-amber-200">{cameraError}</p>
              <p className="text-[11px] text-slate-400">Puedes ingresar el código manualmente abajo:</p>
            </div>
          )}
        </div>

        {/* Input manual de respaldo o pistola USB */}
        <div className="p-3.5 bg-slate-900 border-t border-slate-800">
          <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="O escribe el SKU o código (ej: A0000452)..."
              className="flex-1 h-10 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 font-mono text-xs focus:outline-hidden focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 h-10 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition-colors"
            >
              Ingresar
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};
