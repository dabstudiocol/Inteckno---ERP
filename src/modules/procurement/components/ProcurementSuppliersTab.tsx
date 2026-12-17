import React, { useEffect, useState } from 'react';
import { Plus, FileText, Trash2 } from 'lucide-react';
import { LightTable } from '../../../components/ui/LightTable';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import type { Partner } from '../../../types';
import type { DueDiligenceRecord } from '../../../types/compliance';

interface Props {
  suppliers: Partner[];
  onOpenNewSupplier: () => void;
  onToggleHomologation: (supplier: Partner) => void;
  onSelectFcpr01: (supplier: Partner) => void;
  onDeleteSupplier: (supplier: Partner) => void;
}

export const ProcurementSuppliersTab: React.FC<Props> = ({
  suppliers,
  onOpenNewSupplier,
  onToggleHomologation,
  onSelectFcpr01,
  onDeleteSupplier,
}) => {
  const [ddRecords, setDdRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    return subscribeGranularCollection<DueDiligenceRecord>(COLECCIONES_V3.debidaDiligencia, setDdRecords);
  }, []);

  const getSagrilaftBadge = (s: Partner) => {
    const doc = (s.taxId || s.nit || '').trim().toLowerCase();
    const rec = ddRecords.find(
      (r) =>
        r.status !== 'HISTORICO' &&
        ((doc && (r.entityDocument || '').trim().toLowerCase() === doc) ||
          (r.entityName || '').trim().toLowerCase() === s.name.trim().toLowerCase())
    );
    if (!rec) return { label: 'Sin Expediente', cls: 'bg-[#262B38] text-[#94A3B8]' };
    if (rec.status === 'EN_REVISION' || rec.status === 'PENDIENTE') {
      return { label: 'En Revisión', cls: 'bg-amber-500/20 text-amber-300' };
    }
    if (rec.status === 'RECHAZADO' || rec.status === 'VENCIDO') {
      return { label: 'Vencido', cls: 'bg-rose-500/20 text-rose-300' };
    }
    if (rec.expiresAt) {
      const days = Math.ceil((new Date(rec.expiresAt).getTime() - Date.now()) / 86400000);
      if (days <= 0) return { label: 'Vencido', cls: 'bg-rose-500/20 text-rose-300' };
      if (days < 15) return { label: `Por Vencer (<15d)`, cls: 'bg-amber-500/20 text-amber-300' };
    }
    return { label: 'Vigente', cls: 'bg-emerald-500/20 text-emerald-300' };
  };
  return (
    <div className="bg-[#1E222B] rounded-xl p-4 sm:p-5   shadow-2xs space-y-3.5">
      <div className="flex items-center justify-between pb-2 -b ">
        <div>
          <h3 className="text-base font-bold text-[#F8FAFC]">Directorio de Proveedores y Homologación</h3>
          <p className="text-xs text-[#94A3B8]">Verificación legal por Administración y técnica por Ingeniería</p>
        </div>
        <button
          onClick={onOpenNewSupplier}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
        >
          <Plus size={14} />
          <span>Homologar Proveedor</span>
        </button>
      </div>

      <LightTable
        data={suppliers}
        keyExtractor={(s) => s.id}
        columns={[
          {
            key: 'name',
            header: 'Razón Social / NIT',
            render: (s) => (
              <div>
                <div className="font-bold text-xs text-[#F8FAFC] flex items-center gap-1.5">
                  <span>{s.name}</span>
                  {s.qualityFormatNo && (
                    <span className="px-1.5 py-0.2 rounded-md bg-sky-50 text-[#00668F] font-mono text-[9px] font-extrabold">
                      {s.qualityFormatNo}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  NIT: {s.taxId} • {s.city}, {s.country}
                </div>
              </div>
            ),
          },
          {
            key: 'specialty',
            header: 'Actividad / Especialidad Oficial',
            render: (s) => (
              <div className="max-w-xs">
                <div className="text-xs text-[#F8FAFC] font-semibold line-clamp-1">
                  {s.specialtyActivity || s.category || 'Suministro Industrial STC'}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {s.contactPerson ? `Contacto: ${s.contactPerson}` : (s.phone || 'Sin contacto directo')}
                </div>
              </div>
            ),
          },
          {
            key: 'paymentTerms',
            header: 'Condiciones de Pago',
            render: (s) => <span className="text-xs text-[#94A3B8] font-medium">{s.paymentTerms}</span>,
          },
          {
            key: 'sagrilaft',
            header: 'Cumplimiento SAGRILAFT',
            align: 'center',
            render: (s) => {
              const badge = getSagrilaftBadge(s);
              return (
                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                  {badge.label}
                </span>
              );
            },
          },
          {
            key: 'homologation',
            header: 'Homologación (Legal / Técnica)',
            align: 'center',
            render: (s) => {
              const isFullyHomologated = s.isHomologatedLegal && s.isHomologatedTechnical;
              const supports = (s as any).supports;
              let expiringSoon = false;
              if (supports) {
                const nowMs = Date.now();
                const in30Ms = nowMs + 30 * 86400000;
                for (const doc of Object.values(supports) as any[]) {
                  if (doc?.expiryDate) {
                    const t = new Date(doc.expiryDate).getTime();
                    if (t >= nowMs && t <= in30Ms) {
                      expiringSoon = true;
                      break;
                    }
                  }
                }
              }
              return (
                <div className="flex flex-col items-center gap-1">
                  <button
                    onClick={() => onToggleHomologation(s)}
                    title="Clic para alternar estado de homologación de calidad"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all hover:scale-105 ${
                      isFullyHomologated
                        ? 'bg-emerald-100 text-emerald-900  -emerald-200'
                        : 'bg-rose-100 text-rose-900  -rose-200'
                    }`}
                  >
                    {isFullyHomologated ? '✓ Homologado 100%' : '⚠️ No Homologado'}
                  </button>
                  {expiringSoon && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                      Por vencer (&lt; 30d)
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'actions',
            header: 'Ficha FCPR01 / Acciones',
            align: 'right',
            render: (s) => (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFcpr01(s);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  title="Editar Proveedor"
                >
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFcpr01(s);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#262B38] hover:bg-[#003650] hover:text-white text-[#94A3B8] text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  title="Ver Ficha de Calidad FCPR01 Oficial"
                >
                  <FileText size={12} />
                  <span>Ficha FCPR01</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSupplier(s);
                  }}
                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                  title="Eliminar Proveedor Permanentemente"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
