import React, { useState, useEffect, useRef } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import {
  Camera,
  CameraOff,
  Zap,
  ZapOff,
  RotateCw,
  X,
  ScanLine,
  ZoomIn,
  ZoomOut,
  AlertCircle,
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
  subtitle = 'Apunta la cámara al código de barras del producto o herramienta',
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scannerControlsRef = useRef<IScannerControls | null>(null);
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
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } catch {}
  };

  const stopCamera = () => {
    if (scannerControlsRef.current) {
      try {
        scannerControlsRef.current.stop();
      } catch (e) {}
      scannerControlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsTorchOn(false);
    setHasTorch(false);
    setHasZoom(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    stopCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Tu navegador no tiene permisos o no soporta acceso a la cámara.');
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        await videoEl.play().catch(() => {});
      }

      // Inspección de capacidades de hardware (Linterna / Zoom)
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};
        if (capabilities.torch) {
          setHasTorch(true);
        }
        if (capabilities.zoom) {
          setHasZoom(true);
          setMinZoom(capabilities.zoom.min || 1);
          setMaxZoom(capabilities.zoom.max || 1);
          setZoomLevel(capabilities.zoom.min || 1);
        }
      }

      // Iniciar decodificador ZXing
      if (videoEl) {
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoElement(videoEl, (result) => {
          if (result) {
            const text = result.getText();
            const now = Date.now();
            if (text && (text !== lastScannedCodeRef.current || now - lastScanTimestampRef.current > 1800)) {
              lastScannedCodeRef.current = text;
              lastScanTimestampRef.current = now;
              playBeep();
              onScan(text);
              onClose();
            }
          }
        });
        scannerControlsRef.current = controls;
      }
    } catch (err: any) {
      console.warn('Error al activar cámara:', err);
      setCameraError(err.message || 'No fue posible abrir la cámara en este dispositivo.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      // Pequeño retardo para asegurar que el DOM del modal esté listo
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
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track) {
      try {
        const newState = !isTorchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: newState }],
        });
        setIsTorchOn(newState);
      } catch (e) {
        console.warn('Torch no disponible:', e);
      }
    }
  };

  const applyZoom = async (newZoom: number) => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track) {
      try {
        const clamped = Math.min(maxZoom, Math.max(minZoom, newZoom));
        await (track as any).applyConstraints({
          advanced: [{ zoom: clamped }],
        });
        setZoomLevel(clamped);
      } catch (e) {
        console.warn('Zoom no soportado:', e);
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      playBeep();
      onScan(manualCode.trim());
      setManualCode('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col animate-in zoom-in-95 duration-150">
        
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

        {/* Visor de Cámara con Retícula */}
        <div className="relative bg-black aspect-4/3 w-full overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            autoPlay
            playsInline
            muted
          />

          {/* Retícula de Enfoque */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
            <div className="relative w-48 h-48 sm:w-56 sm:h-56 border-2 border-dashed border-sky-400/70 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.25)]">
              <div className="absolute top-0 left-0 w-5 h-5 border-t-3 border-l-3 border-white rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-5 h-5 border-t-3 border-r-3 border-white rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-5 h-5 border-b-3 border-l-3 border-white rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-5 h-5 border-b-3 border-r-3 border-white rounded-br-lg" />
              <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />
            </div>
          </div>

          {/* Controles sobre la cámara (Linterna, Cambio de cámara, Zoom) */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-slate-900/70 backdrop-blur-md p-1 rounded-2xl border border-white/10 z-10">
            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2 rounded-xl transition-all cursor-pointer ${
                  isTorchOn ? 'bg-amber-400 text-slate-950 font-bold' : 'text-white hover:bg-white/20'
                }`}
                title={isTorchOn ? 'Apagar Linterna' : 'Encender Linterna'}
              >
                {isTorchOn ? <ZapOff size={15} /> : <Zap size={15} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="p-2 rounded-xl text-white hover:bg-white/20 transition-all cursor-pointer"
              title="Girar Cámara"
            >
              <RotateCw size={15} />
            </button>

            {hasZoom && maxZoom > minZoom && (
              <div className="flex items-center gap-1 pl-1 border-l border-white/20">
                <button
                  type="button"
                  onClick={() => applyZoom(zoomLevel - 0.5)}
                  disabled={zoomLevel <= minZoom}
                  className="p-1.5 rounded-lg text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut size={13} />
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
                  <ZoomIn size={13} />
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="absolute inset-0 bg-slate-900/90 p-6 flex flex-col items-center justify-center text-center gap-2 text-white">
              <AlertCircle size={32} className="text-amber-400" />
              <p className="text-xs font-bold text-amber-200">{cameraError}</p>
              <p className="text-[11px] text-slate-400">Puedes ingresar el código manualmente abajo:</p>
            </div>
          )}
        </div>

        {/* Input manual de respaldo o pistola USB */}
        <div className="p-3 bg-slate-900 border-t border-slate-800">
          <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="O ingresa SKU / Código manual..."
              className="flex-1 h-9 px-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 font-mono text-xs focus:outline-hidden focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-3.5 h-9 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs cursor-pointer transition-colors"
            >
              Ingresar
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};
