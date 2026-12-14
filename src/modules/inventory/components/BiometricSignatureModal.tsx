import React, { useRef, useState, useEffect, useMemo } from 'react';
import { PenTool, RotateCcw, Check, X, ShieldCheck } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface BiometricSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (signatureData: {
    signatureUrl: string;
    storagePath?: string;
    signerName: string;
    signerDoc: string;
    timestamp: string;
  }) => void;
  title?: string;
  subtitle?: string;
  defaultSignerName?: string;
  defaultSignerDoc?: string;
}

export const BiometricSignatureModal: React.FC<BiometricSignatureModalProps> = ({
  isOpen,
  onClose,
  onSave,
  title = 'Firma del Responsable de lo que sale',
  subtitle = 'Estampe de firma biométrica para autorización y custodia oficial de equipos o materiales.',
  defaultSignerName = '',
  defaultSignerDoc = '',
}) => {
  const { employees, users, notify } = useErp();
  const [isSaving, setIsSaving] = useState(false);
  const peopleOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; doc: string }>();
    (employees || []).forEach((e) => {
      if (e.name) {
        map.set(e.name.toLowerCase(), {
          id: e.name,
          name: e.name,
          doc: (e as any).nationalId || (e as any).cedula || (e as any).documentNumber || '',
        });
      }
    });
    (users || []).forEach((u) => {
      if (u.name && !map.has(u.name.toLowerCase())) {
        map.set(u.name.toLowerCase(), {
          id: u.name,
          name: u.name,
          doc: (u as any).nationalId || (u as any).cedula || (u as any).documentNumber || '',
        });
      }
    });
    return Array.from(map.values());
  }, [employees, users]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [signerName, setSignerName] = useState(defaultSignerName);
  const [signerDoc, setSignerDoc] = useState(defaultSignerDoc);

  useEffect(() => {
    if (defaultSignerName) setSignerName(defaultSignerName);
    if (defaultSignerDoc) setSignerDoc(defaultSignerDoc);
  }, [defaultSignerName, defaultSignerDoc, isOpen]);

  if (!isOpen) return null;

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setHasDrawn(true);

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#005273';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn || isSaving) return;

    setIsSaving(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('No se pudo generar la imagen de la firma.');
      const file = new File([blob], `firma_${Date.now()}.png`, { type: 'image/png' });
      const { urlArchivo, storagePath } = await uploadInventoryDocument('remisiones/firmas', file);
      onSave({
        signatureUrl: urlArchivo,
        storagePath,
        signerName: signerName.trim() || 'Técnico Responsable',
        signerDoc: signerDoc.trim() || 'C.C. Registrada',
        timestamp: new Date().toISOString(),
      });
      onClose();
    } catch (err: any) {
      notify('urgent', 'Error al guardar firma', err?.message || 'No se pudo subir la firma a Storage.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden max-h-[90vh] flex flex-col overflow-y-auto animate-in zoom-in-95 duration-150">
        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#161920]  ">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#0284C7]/15 text-[#38BDF8]">
              <PenTool size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#F8FAFC]">{title}</h3>
              <p className="text-[11px] text-[#94A3B8]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-700 block mb-1">Responsable de la entrega</label>
              <CreatableSelect
                value={signerName}
                options={peopleOptions.map((p) => ({ id: p.name, name: p.name }))}
                onChange={(val) => {
                  setSignerName(val);
                  const found = peopleOptions.find((p) => p.name.toLowerCase() === val.toLowerCase());
                  if (found?.doc) {
                    setSignerDoc(found.doc);
                  }
                }}
                placeholder="Seleccionar o escribir responsable..."
                allowCustomText={true}
              />
            </div>
            <div>
              <label className="font-bold text-gray-700 block mb-1">Documento de Identidad (C.C.)</label>
              <input
                type="text"
                required
                value={signerDoc}
                onChange={(e) => setSignerDoc(e.target.value)}
                placeholder="Ej. C.C. 1.037.620.119"
                className="w-full p-2.5 rounded-xl   bg-[#161920] focus:bg-[#1E222B] focus:outline-hidden focus:]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-gray-700 flex items-center gap-1.5">
                <span>Firma en Pantalla (Táctil o Mouse)</span>
                {hasDrawn && (
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                    <ShieldCheck size={11} /> Capturada
                  </span>
                )}
              </label>
              <button
                type="button"
                onClick={clearCanvas}
                className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Borrar trazo</span>
              </button>
            </div>

            <div className="   rounded-xl overflow-hidden bg-[#161920] relative touch-none">
              <canvas
                ref={canvasRef}
                width={460}
                height={160}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full h-40 cursor-crosshair bg-[#1E222B]"
              />
              {!hasDrawn && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-gray-300 font-medium text-xs">
                  Firma aquí con el dedo o stylus...
                </div>
              )}
            </div>
            <p className="text-[10px] text-gray-400 mt-1 italic">
              Esta firma se registrará con sello de tiempo UTC e identificación del usuario en la bitácora forense de Inteckno S.A.S.
            </p>
          </div>
        </div>

        {/* Pie */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-gray-50  ">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/60 cursor-pointer"
          >
            Cancelar
          </button>
          {(() => {
            const emp: any = (employees || []).find(
              (e) => e.fullName?.toLowerCase() === signerName.trim().toLowerCase()
            );
            if (!emp) return null;
            const now = Date.now();
            const expiredItems: string[] = [];
            if (emp.medicalExamExpiry && new Date(emp.medicalExamExpiry).getTime() < now) expiredItems.push('Examen Médico');
            if (emp.heightsCertExpiry && new Date(emp.heightsCertExpiry).getTime() < now) expiredItems.push('Curso de Alturas');
            if (expiredItems.length === 0) {
              return (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-50   text-emerald-800 text-[11px] font-semibold">
                  🟢 Vigencia HSEQ al día para {emp.fullName}
                </div>
              );
            }
            return (
              <div className="px-3 py-1.5 rounded-lg bg-rose-50   text-rose-800 text-[11px] font-bold">
                🔴 Alerta HSEQ: {emp.fullName} tiene vencido: {expiredItems.join(', ')}
              </div>
            );
          })()}

          <button
            type="button"
            disabled={!hasDrawn || !signerName.trim()}
            onClick={handleSave}
            className={`px-5 py-2 rounded-xl text-white font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer ${
              hasDrawn && signerName.trim()
                ? 'bg-[#00668F] hover:bg-[#005073]'
                : 'bg-gray-300 cursor-not-allowed'
            }`}
          >
            <Check size={14} />
            <span>Confirmar y Estampar Firma</span>
          </button>
          <button
            type="button"
            disabled={!signerName.trim()}
            onClick={() => {
              if (!signerName.trim()) return;
              confirm(`SESSION_PIN_${Date.now()}`);
            }}
            className={`px-3.5 py-2 rounded-xl font-bold text-xs text-white transition-all flex items-center gap-1.5 ${
              signerName.trim()
                ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer'
                : 'bg-gray-300 cursor-not-allowed'
            }`}
            title="Confirmación rápida en escritorio sin pantalla táctil"
          >
            <Check size={14} />
            <span>Confirmar con Sesión (PC)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
