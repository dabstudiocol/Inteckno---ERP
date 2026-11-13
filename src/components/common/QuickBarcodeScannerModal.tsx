import React, { useState, useEffect, useRef } from 'react';
import { BrowserMultiFormatReader, BarcodeFormat } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isScanningActiveRef = useRef<boolean>(false);
  const isProcessingFrameRef = useRef<boolean>(false);

  // Canvases fuera de pantalla para muestreo 0° y 90° (omnilineal)
  const canvas0Ref = useRef<HTMLCanvasElement | null>(null);
  const canvas90Ref = useRef<HTMLCanvasElement | null>(null);

  const lastScannedCodeRef = useRef<string>('');
  const lastScanTimestampRef = useRef<number>(0);

  // Instancia única y reusada de ZXing MultiFormatReader con TRY_HARDER
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);

  if (!codeReaderRef.current) {
    const hints = new Map<any, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.ITF,
      BarcodeFormat.CODABAR,
      BarcodeFormat.QR_CODE,
      BarcodeFormat.DATA_MATRIX,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    codeReaderRef.current = new BrowserMultiFormatReader(hints);
  }

  const playBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, ctx.currentTime);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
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
    isScanningActiveRef.current = false; // Pausa el muestreo al acertar

    playBeep();
    setDetectedBadge(clean);

    setTimeout(() => {
      onScan(clean);
      onClose();
    }, 200);
  };

  const stopCamera = () => {
    isScanningActiveRef.current = false;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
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
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          // @ts-ignore
          focusMode: 'continuous',
        },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
      }

      // Inspección de Torch y Zoom de la pista de video
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = track.getCapabilities?.() || {};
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

      isScanningActiveRef.current = true;
      scanLoop();
    } catch (err: any) {
      console.warn('Error abriendo cámara nativa:', err);
      setCameraError(err?.message || 'No fue posible abrir la cámara en este dispositivo.');
    }
  };

  // Bucle de escaneo omnidireccional: prueba 0° y 90° de rotación en cada cuadro
  const scanLoop = () => {
    if (!isScanningActiveRef.current) return;

    const video = videoRef.current;
    const reader = codeReaderRef.current;

    if (
      video &&
      video.readyState >= 2 && // HAVE_CURRENT_DATA o superior
      video.videoWidth > 0 &&
      video.videoHeight > 0 &&
      reader &&
      !isProcessingFrameRef.current
    ) {
      isProcessingFrameRef.current = true;

      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        // 1. Muestreo Horizontal (0°)
        if (!canvas0Ref.current) {
          canvas0Ref.current = document.createElement('canvas');
        }
        const c0 = canvas0Ref.current;
        if (c0.width !== vw || c0.height !== vh) {
          c0.width = vw;
          c0.height = vh;
        }
        const ctx0 = c0.getContext('2d', { willReadFrequently: true });
        let decodedText: string | null = null;

        if (ctx0) {
          ctx0.drawImage(video, 0, 0, vw, vh);
          try {
            const res0 = reader.decodeFromCanvas(c0);
            if (res0) {
              decodedText = res0.getText();
            }
          } catch {
            // No encontrado a 0°, se prueba a 90°
          }
        }

        // 2. Si falló a 0°, probar Muestreo Vertical (90° girado)
        // CRÍTICO: Los códigos de barra impresos verticalmente (como en herramientas)
        // se leen inmediatamente rotando la matriz de pixeles 90 grados.
        if (!decodedText) {
          if (!canvas90Ref.current) {
            canvas90Ref.current = document.createElement('canvas');
          }
          const c90 = canvas90Ref.current;
          // Invertir ancho y alto para 90 grados
          if (c90.width !== vh || c90.height !== vw) {
            c90.width = vh;
            c90.height = vw;
          }
          const ctx90 = c90.getContext('2d', { willReadFrequently: true });
          if (ctx90) {
            ctx90.save();
            ctx90.translate(vh / 2, vw / 2);
            ctx90.rotate((90 * Math.PI) / 180);
            ctx90.drawImage(video, -vw / 2, -vh / 2, vw, vh);
            ctx90.restore();

            try {
              const res90 = reader.decodeFromCanvas(c90);
              if (res90) {
                decodedText = res90.getText();
              }
            } catch {
              // No detectado aún en este cuadro
            }
          }
        }

        if (decodedText) {
          handleDetectedCode(decodedText);
          return;
        }
      } catch (e) {
        // Ignorar excepciones de cuadro en el bucle
      } finally {
        isProcessingFrameRef.current = false;
      }
    }

    if (isScanningActiveRef.current) {
      animationFrameRef.current = requestAnimationFrame(scanLoop);
    }
  };

  useEffect(() => {
    if (isOpen) {
      // Limpiar rastro de escaneos previos para permitir escaneos sucesivos inmediatos
      lastScannedCodeRef.current = '';
      lastScanTimestampRef.current = 0;
      setDetectedBadge(null);
      setManualCode('');

      const t = setTimeout(() => {
        startCamera();
      }, 150);
      return () => {
        clearTimeout(t);
        stopCamera();
      };
    } else {
      stopCamera();
      setDetectedBadge(null);
      lastScannedCodeRef.current = '';
    }
  }, [isOpen, facingMode]);

  const toggleTorch = async () => {
    if (!mediaStreamRef.current) return;
    const track = mediaStreamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextState = !isTorchOn;
      await track.applyConstraints({
        advanced: [{ torch: nextState } as any],
      });
      setIsTorchOn(nextState);
    } catch (e) {
      console.warn('Linterna no soportada o bloqueada:', e);
    }
  };

  const applyZoom = async (newZoom: number) => {
    if (!mediaStreamRef.current) return;
    const track = mediaStreamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const clamped = Math.max(minZoom, Math.min(maxZoom, newZoom));
      await track.applyConstraints({
        advanced: [{ zoom: clamped } as any],
      });
      setZoomLevel(clamped);
    } catch (e) {
      console.warn('Zoom no soportado:', e);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDetectedCode(manualCode.trim());
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        
        {/* Cabecera Compacta */}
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

        {/* Visor de Cámara Nativo Directo */}
        <div className="relative bg-black w-full min-h-[340px] max-h-[440px] overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="w-full h-full object-cover"
          />

          {/* Guía de lectura en cruz y marco omnidireccional */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            {/* Mirilla Rectangular 1D */}
            <div className="relative w-64 h-44 rounded-2xl border-2 border-dashed border-sky-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-center justify-center">
              {/* Línea Láser Horizontal */}
              <div className="absolute inset-x-3 h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />
              {/* Línea Láser Vertical para códigos verticales */}
              <div className="absolute inset-y-3 w-0.5 bg-emerald-400/80 shadow-[0_0_8px_#34d399]" />
              
              <div className="absolute -bottom-8 px-2.5 py-1 rounded-full bg-slate-900/90 border border-white/10 text-[10px] text-sky-200 font-semibold tracking-wide whitespace-nowrap shadow-md">
                Lectura 360° (Horizontal o Vertical)
              </div>
            </div>
          </div>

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
