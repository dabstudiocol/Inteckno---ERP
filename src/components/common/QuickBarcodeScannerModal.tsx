import React, { useState, useEffect, useRef } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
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
  HelpCircle,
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
  const [isScanningActive, setIsScanningActive] = useState<boolean>(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scannerControlsRef = useRef<IScannerControls | null>(null);
  const barcodeDetectorTimerRef = useRef<any>(null);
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
    onScan(clean);
    onClose();
  };

  const stopCamera = () => {
    if (barcodeDetectorTimerRef.current) {
      clearInterval(barcodeDetectorTimerRef.current);
      barcodeDetectorTimerRef.current = null;
    }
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

      // Constraints de alta resolución y autofoco continuo para captar barras finas
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920, min: 1280 },
          height: { ideal: 1080, min: 720 },
          advanced: [{ focusMode: 'continuous' } as any],
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints).catch(async () => {
        // Fallback estándar si advanced constraints fallan
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false,
        });
      });

      streamRef.current = stream;

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        videoEl.setAttribute('autoplay', 'true');
        videoEl.muted = true;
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

      // MOTOR HÍBRIDO 1: W3C BarcodeDetector Nativo (Acelerado por Hardware en Chrome/Android e iOS Safari)
      let nativeDetectorActive = false;
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window && videoEl) {
        try {
          const supportedFormats = await (window as any).BarcodeDetector.getSupportedFormats?.() || [];
          const formatsToLook = [
            'code_128',
            'code_39',
            'code_93',
            'ean_13',
            'ean_8',
            'upc_a',
            'upc_e',
            'qr_code',
            'data_matrix',
            'itf',
            'codabar',
          ].filter((f) => supportedFormats.length === 0 || supportedFormats.includes(f));

          const detector = new (window as any).BarcodeDetector({
            formats: formatsToLook.length > 0 ? formatsToLook : undefined,
          });

          barcodeDetectorTimerRef.current = setInterval(async () => {
            if (!videoEl || videoEl.readyState < 2) return;
            try {
              const barcodes = await detector.detect(videoEl);
              if (barcodes && barcodes.length > 0) {
                const first = barcodes[0];
                if (first.rawValue) {
                  handleDetectedCode(first.rawValue);
                }
              }
            } catch (detErr) {}
          }, 150);

          nativeDetectorActive = true;
        } catch (e) {
          console.warn('BarcodeDetector nativo no inicializado, usando ZXing:', e);
        }
      }

      // MOTOR HÍBRIDO 2: ZXing Multi-Format con TRY_HARDER y todos los formatos industriales
      if (videoEl) {
        try {
          const hints = new Map();
          const formats = [
            BarcodeFormat.CODE_128,
            BarcodeFormat.CODE_39,
            BarcodeFormat.CODE_93,
            BarcodeFormat.EAN_13,
            BarcodeFormat.EAN_8,
            BarcodeFormat.UPC_A,
            BarcodeFormat.UPC_E,
            BarcodeFormat.QR_CODE,
            BarcodeFormat.DATA_MATRIX,
            BarcodeFormat.ITF,
            BarcodeFormat.CODABAR,
          ];
          hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
          hints.set(DecodeHintType.TRY_HARDER, true);

          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
          const controls = await reader.decodeFromVideoElement(videoEl, (result) => {
            if (result) {
              const text = result.getText();
              handleDetectedCode(text);
            }
          });
          scannerControlsRef.current = controls;
        } catch (zxErr) {
          console.warn('[ZXing Scanner] Inicialización del lector:', zxErr);
        }
      }
    } catch (err: any) {
      console.warn('Error al activar cámara:', err);
      setCameraError(err.message || 'No fue posible abrir la cámara en este dispositivo.');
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

        {/* Visor de Cámara Panorámico con Retícula 1D/2D */}
        <div className="relative bg-black w-full h-80 sm:h-96 overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            className="w-full h-full object-contain bg-black"
            autoPlay
            playsInline
            muted
          />

          {/* Retícula de Enfoque Adaptativa para Código de Barras Horizontal y QR */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-4">
            <div className="relative w-72 h-44 sm:w-80 sm:h-48 border-2 border-dashed border-sky-400/90 rounded-2xl flex items-center justify-center shadow-[0_0_25px_rgba(56,189,248,0.35)]">
              {/* Esquinas de encuadre */}
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
              
              {/* Láser de escaneo activo con brillo */}
              <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_10px_#f43f5e] animate-pulse" />
            </div>
          </div>

          {/* Tips de enfoque flotante */}
          <div className="absolute bottom-3 inset-x-0 text-center pointer-events-none px-4">
            <span className="inline-block px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-[10.5px] font-bold text-sky-200 shadow-md">
              Alinea las barras dentro del recuadro (puedes acercar o hacer zoom)
            </span>
          </div>

          {/* Controles de Hardware sobre la cámara */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 z-10 shadow-lg">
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
            <div className="absolute inset-0 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center gap-2 text-white">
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
