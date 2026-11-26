import React, { useState, useEffect, useRef } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import {
  Barcode,
  Camera,
  CameraOff,
  Zap,
  ZapOff,
  ScanLine,
  Search,
  Package,
  Truck,
  PlusCircle,
  History,
  Printer,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  X,
  Building,
  DollarSign,
  Tag,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Product, EquipmentTool, Project, DispatchRemission } from '../../../types';
import { OpticalScannerActionModals, useItemKardexMovements } from './OpticalScannerActionModals';
import { OpticalScannerDetectedCard, ScanHistoryItem } from './OpticalScannerDetectedCard';

interface OpticalBarcodeScannerTabProps {
  products: Product[];
  equipment: EquipmentTool[];
  projects: Project[];
  remissions: DispatchRemission[];
  onDispatchItem: (product: Product, qty: number, projectId: string) => void;
  onQuickStockEntry: (product: Product, addedQty: number, targetWarehouse: string, reason: string) => void;
  onPrintLabel: (product: Product) => void;
  notify?: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
}

export const OpticalBarcodeScannerTab: React.FC<OpticalBarcodeScannerTabProps> = ({
  products,
  equipment,
  projects,
  remissions,
  onDispatchItem,
  onQuickStockEntry,
  onPrintLabel,
  notify,
}) => {
  // Estado de la cámara y hardware
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [isBarcodeDetectorSupported, setIsBarcodeDetectorSupported] = useState<boolean>(false);

  // Entrada manual / Pistola USB
  const [manualInput, setManualInput] = useState<string>('');
  const [scanMessage, setScanMessage] = useState<string>('');
  const [scannedItem, setScannedItem] = useState<Product | EquipmentTool | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);

  // Modales operativos rápidos
  const [isQuickEntryModalOpen, setIsQuickEntryModalOpen] = useState<boolean>(false);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState<boolean>(false);
  const [isKardexModalOpen, setIsKardexModalOpen] = useState<boolean>(false);

  // Referencias DOM
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const lastScannedCodeRef = useRef<string>('');
  const lastScanTimestampRef = useRef<number>(0);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const scannerControlsRef = useRef<IScannerControls | null>(null);

  // Verificar soporte de BarcodeDetector de la API Web W3C
  useEffect(() => {
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      setIsBarcodeDetectorSupported(true);
    } else {
      setIsBarcodeDetectorSupported(false);
    }
  }, []);

  // Función de pitido acústico (Web Audio API)
  const playBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // Tono A5 profesional
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } catch {
      // AudioContext bloqueado o no disponible
    }
  };

  // Detener la cámara al desmontar
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (scannerControlsRef.current) {
      try {
        scannerControlsRef.current.stop();
      } catch (e) {
        // Ignorar si ya estaba detenido
      }
      scannerControlsRef.current = null;
    }
    codeReaderRef.current = null;
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsTorchOn(false);
    setHasTorch(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    stopCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Tu navegador o dispositivo no permite acceso a cámaras de video.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      setIsCameraActive(true);

      // Esperar al siguiente tick para que videoRef esté montado en el DOM
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play().catch(() => {});

          try {
            const reader = new BrowserMultiFormatReader();
            codeReaderRef.current = reader;
            const controls = await reader.decodeFromVideoElement(
              videoRef.current,
              (result) => {
                if (result) {
                  const detected = result.getText();
                  const now = Date.now();
                  if (detected && (detected !== lastScannedCodeRef.current || now - lastScanTimestampRef.current > 2000)) {
                    lastScannedCodeRef.current = detected;
                    lastScanTimestampRef.current = now;
                    playBeep();
                    handleLookupCode(detected);
                  }
                }
              }
            );
            scannerControlsRef.current = controls;
          } catch (zxErr) {
            console.warn('[ZXing Scanner] Inicialización del lector:', zxErr);
          }
        }
      }, 100);

      // Comprobar si la cámara tiene linterna / flash (Torch)
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};
        if (capabilities.torch) {
          setHasTorch(true);
        }
      }
    } catch (err: any) {
      console.warn('Error al iniciar cámara:', err);
      setCameraError(err.message || 'No fue posible acceder a la cámara.');
      setIsCameraActive(false);
    }
  };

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
        console.warn('Error al alternar linterna:', e);
      }
    }
  };

  const toggleCameraFacing = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (isCameraActive) {
      setTimeout(() => {
        startCamera();
      }, 50);
    }
  };

  // Búsqueda y enlace relacional del código leído
  const handleLookupCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;

    // 1. Buscar en Repuestos / Productos
    const foundProduct = products.find(
      (p) =>
        p.sku.toUpperCase() === clean ||
        p.name.toUpperCase().includes(clean) ||
        (p.serialNumber && p.serialNumber.toUpperCase() === clean) ||
        (p.m365ExcelRowId && p.m365ExcelRowId.toUpperCase() === clean)
    );

    if (foundProduct) {
      setScannedItem(foundProduct);
      setScanMessage(`✓ Repuesto Encontrado: ${foundProduct.name}`);
      setScanHistory((prev) => [
        {
          id: `scan-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          code: clean,
          name: foundProduct.name,
          type: 'repuesto',
          stock: foundProduct.availableStock,
          item: foundProduct,
        },
        ...prev.slice(0, 19),
      ]);
      return;
    }

    // 2. Buscar en Herramientas / Instrumentos de Medición END
    const foundEquipment = equipment.find(
      (e) =>
        e.code.toUpperCase() === clean ||
        (e.serialNumber && e.serialNumber.toUpperCase() === clean) ||
        e.name.toUpperCase().includes(clean)
    );

    if (foundEquipment) {
      setScannedItem(foundEquipment);
      setScanMessage(`✓ Instrumento/Herramienta Encontrada: ${foundEquipment.name} (${foundEquipment.code})`);
      setScanHistory((prev) => [
        {
          id: `scan-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          code: clean,
          name: foundEquipment.name,
          type: 'equipo',
          stock: 1,
          item: foundEquipment,
        },
        ...prev.slice(0, 19),
      ]);
      return;
    }

    // No encontrado
    setScannedItem(null);
    setScanMessage(`⚠️ Código "${code}" no registrado en el inventario ni en herramientas STC.`);
    setScanHistory((prev) => [
      {
        id: `scan-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        code: clean,
        name: 'No registrado',
        type: 'no_encontrado',
        stock: 0,
      },
      ...prev.slice(0, 19),
    ]);
  };

  const handleManualSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!manualInput.trim()) return;
    playBeep();
    handleLookupCode(manualInput);
  };

  const itemKardexMovements = useItemKardexMovements(scannedItem, remissions);

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Encabezado y Selector de Modo */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <Barcode className="text-[#00668F]" size={22} />
              <span>Estación Óptica de Código de Barras & QR STC</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Lector Universal Activo
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Escaneo en tiempo real por cámara óptica universal (ZXing 1D/2D + QR), pistola láser USB/Bluetooth o búsqueda directa de referencias.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isCameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <Camera size={16} />
                <span>Activar Cámara</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                {hasTorch && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    className={`p-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      isTorchOn
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                    }`}
                    title={isTorchOn ? 'Apagar Linterna' : 'Encender Linterna'}
                  >
                    {isTorchOn ? <Zap size={16} /> : <ZapOff size={16} />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleCameraFacing}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all border border-slate-200 cursor-pointer"
                  title="Cambiar Cámara (Frontal / Trasera)"
                >
                  <RotateCw size={16} />
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <CameraOff size={15} />
                  <span>Pausar</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Viewport de Cámara Óptica Activa */}
        {isCameraActive && (
          <div className="mt-4 relative max-w-lg mx-auto bg-slate-950 rounded-2xl overflow-hidden border-2 border-[#00668F] shadow-lg">
            <video
              ref={videoRef}
              className="w-full h-64 sm:h-80 object-cover"
              autoPlay
              playsInline
              muted
            />

            {/* Retícula de Enfoque Láser Visual */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              <div className="relative w-48 h-48 sm:w-64 sm:h-64 border-2 border-dashed border-sky-400/80 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.25)]">
                {/* Esquinas sólidas de encuadre */}
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-white rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-white rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-white rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-white rounded-br-lg" />

                {/* Línea Láser Animada */}
                <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />
              </div>
            </div>

            <div className="absolute bottom-2 inset-x-0 text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-xs text-[11px] font-bold text-sky-200">
                Apunta el código de barras o QR dentro del recuadro
              </span>
            </div>
          </div>
        )}

        {cameraError && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-amber-600" />
            <span>{cameraError} Puedes ingresar el código manualmente o conectar una pistola USB/Bluetooth.</span>
          </div>
        )}

        {/* Input de Pistola Láser USB / Teclado */}
        <form onSubmit={handleManualSearch} className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <ScanLine size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Escanea con la pistola USB o escribe el SKU (ej: CAB-001, PIN-1709)..."
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-[#00668F] focus:ring-1 focus:ring-[#00668F]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Search size={15} />
            <span>Buscar</span>
          </button>
        </form>

        {/* Artículos de prueba rápida tomados del inventario real */}
        {products.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Referencias frecuentes:</span>
            {products.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setManualInput(p.sku);
                  playBeep();
                  handleLookupCode(p.sku);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono font-semibold transition-colors cursor-pointer"
              >
                {p.sku}
              </button>
            ))}
          </div>
        )}

        {/* Mensaje de estado de escaneo */}
        {scanMessage && (
          <div
            className={`mt-3 p-3 rounded-xl text-xs font-bold text-center ${
              scanMessage.startsWith('✓')
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {scanMessage}
          </div>
        )}
      </div>

      <OpticalScannerDetectedCard
        scannedItem={scannedItem}
        scanHistory={scanHistory}
        kardexCount={itemKardexMovements.length}
        onOpenDispatch={() => setIsDispatchModalOpen(true)}
        onOpenQuickEntry={() => setIsQuickEntryModalOpen(true)}
        onOpenKardex={() => setIsKardexModalOpen(true)}
        onPrintLabel={onPrintLabel}
        onClearHistory={() => setScanHistory([])}
        onSelectFromHistory={(item) => {
          if (item.item) {
            setScannedItem(item.item);
            setScanMessage(`✓ Reabierto: ${item.name}`);
          }
        }}
      />

      <OpticalScannerActionModals
        scannedItem={scannedItem}
        setScannedItem={setScannedItem}
        projects={projects}
        remissions={remissions}
        isDispatchModalOpen={isDispatchModalOpen}
        setIsDispatchModalOpen={setIsDispatchModalOpen}
        isQuickEntryModalOpen={isQuickEntryModalOpen}
        setIsQuickEntryModalOpen={setIsQuickEntryModalOpen}
        isKardexModalOpen={isKardexModalOpen}
        setIsKardexModalOpen={setIsKardexModalOpen}
        onDispatchItem={onDispatchItem}
        onQuickStockEntry={onQuickStockEntry}
        notify={notify}
      />
    </div>
  );
};
