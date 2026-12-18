import React, { useState } from 'react';
import { Truck, ExternalLink, ShieldCheck } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';

interface Props {
  carrier: string;
  setCarrier: (val: string) => void;
  tracking: string;
  setTracking: (val: string) => void;
  certNumber: string;
  setCertNumber: (val: string) => void;
  certUrl: string;
  setCertUrl: (val: string) => void;
  onSaveLogistics: () => void;
}

export const PoDetailLogisticsTab: React.FC<Props> = ({
  carrier,
  setCarrier,
  tracking,
  setTracking,
  certNumber,
  setCertNumber,
  certUrl,
  setCertUrl,
  onSaveLogistics,
}) => {
  const [uploadingCert, setUploadingCert] = useState(false);
  return (
  <div className="space-y-4">
    <div>
      <h3 className="text-sm font-bold text-slate-900">Trazabilidad Logística y Certificados de Calidad</h3>
      <p className="text-xs text-slate-500">
        Monitoreo de transportadora en ruta y certificados de calidad / Mill Test
      </p>
    </div>

    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs">
      <div className="font-bold text-slate-900 flex items-center gap-1.5">
        <Truck size={16} className="text-[#00668F]" /> Despacho y Transportadora de Carga
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-700 font-semibold mb-1">Empresa Transportadora</label>
          <CreatableSelect
            options={[
              { id: 'Envía Colvanes', name: 'Envía Colvanes' },
              { id: 'Servientrega', name: 'Servientrega' },
              { id: 'Coordinadora Mercantil', name: 'Coordinadora Mercantil' },
              { id: 'TCC', name: 'TCC (Transportadora Comercial Colombia)' },
              { id: 'InterRapidísimo', name: 'InterRapidísimo' },
              { id: 'Camioneta Propia Inteckno', name: 'Camioneta Propia Inteckno (Cuadrilla STC)' },
              { id: 'Transporte Internacional / Agente de Carga', name: 'Transporte Internacional / Agente de Carga' },
            ]}
            value={carrier}
            onChange={(val) => setCarrier(val)}
            allowCustomText={true}
            placeholder="Seleccionar o escribir transportadora..."
          />
        </div>

        <div>
          <label className="block text-slate-700 font-semibold mb-1">Número de Guía de Envío</label>
          <input
            type="text"
            placeholder="Ej: 0192837465"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
          />
        </div>
      </div>

      {tracking && (
        <div className="flex items-center gap-2 pt-1 text-xs text-[#00668F]">
          <ExternalLink size={14} />
          <a
            href={`https://google.com/search?q=${carrier}+guia+${tracking}`}
            target="_blank"
            rel="noreferrer"
            className="underline font-bold hover:text-[#004e6e]"
          >
            Consultar Rastreo en Línea de {carrier} (Guía: {tracking})
          </a>
        </div>
      )}
    </div>

    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-slate-900 flex items-center gap-1.5">
          <ShieldCheck size={16} className="text-emerald-700" /> Certificado de Calidad del Fabricante (Mill Test)
        </div>
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new CustomEvent('inteckno:notify-engineering-cert', { detail: { certNumber, certUrl } }));
          }}
          className="px-3 py-1.5 rounded-lg bg-[#003650] hover:bg-[#00283c] text-white font-bold text-[11px] cursor-pointer transition-colors"
        >
          Notificar a Ingeniería para Validación de Certificado
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-700 font-semibold mb-1">N° de Certificado Técnico / Colada</label>
          <input
            type="text"
            placeholder="Ej: CERT-FATZER-2026-99"
            value={certNumber}
            onChange={(e) => setCertNumber(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
          />
        </div>

        <div>
          <label className="block text-slate-700 font-semibold mb-1">Enlace / Archivo del Certificado PDF</label>
          <div className="space-y-1.5">
            <input
              type="file"
              accept=".pdf,image/*"
              disabled={uploadingCert}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadingCert(true);
                try {
                  const res = await uploadInventoryDocument('certificados_oc', file);
                  if (res?.urlArchivo) setCertUrl(res.urlArchivo);
                } finally {
                  setUploadingCert(false);
                }
              }}
              className="w-full text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#003650] file:text-white file:font-bold cursor-pointer"
            />
            <input
              type="text"
              placeholder={uploadingCert ? 'Subiendo PDF a Storage...' : 'URL del documento en la nube o Drive'}
              value={certUrl}
              onChange={(e) => setCertUrl(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onSaveLogistics}
          className="px-4 py-1.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold cursor-pointer transition-colors"
        >
          Guardar Datos de Logística y Calidad
        </button>
      </div>
    </div>
  </div>
  );
};
