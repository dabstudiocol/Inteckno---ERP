import React, { useEffect, useMemo, useState } from 'react';
import { Plus, FileText, Trash2, Search } from 'lucide-react';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'homologados' | 'no_homologados' | 'por_vencer'>('todos');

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
    if (!rec) return { label: 'Pendiente', cls: 'bg-[#262B38] text-[#94A3B8]' };
    if (rec.status === 'RECHAZADO') {
      return { label: 'Rechazado', cls: 'bg-rose-500/20 text-rose-300' };
    }
    if (rec.status === 'VENCIDO') {
      return { label: 'Vencido', cls: 'bg-rose-500/20 text-rose-300' };
    }
    if (rec.status !== 'APROBADO') {
      return { label: 'Pendiente', cls: 'bg-amber-500/20 text-amber-300' };
    }
    if (rec.expiresAt) {
      const days = Math.ceil((new Date(rec.expiresAt).getTime() - Date.now()) / 86400000);
      if (days <= 0) return { label: 'Vencido', cls: 'bg-rose-500/20 text-rose-300' };
      if (days < 15) return { label: `Por Vencer (<15d)`, cls: 'bg-amber-500/20 text-amber-300' };
    }
    return { label: 'Vigente', cls: 'bg-emerald-500/20 text-emerald-300' };
  };

  const hasExpiringSupport = (s: Partner) => {
    const supports = (s as any).supports;
    if (!supports) return false;
    const nowMs = Date.now();
    const in30Ms = nowMs + 30 * 86400000;
    for (const doc of Object.values(supports) as any[]) {
      if (doc?.expiryDate) {
        const t = new Date(doc.expiryDate).getTime();
        if (t >= nowMs && t <= in30Ms) return true;
      }
    }
    return false;
  };

  const isSupplierHomologated = (s: Partner) => {
    const ext = s as any;
    const legalOk = Boolean(ext.legalApproved || s.isHomologatedLegal || ext.homologationStatus === 'HOMOLOGADO');
    const techOk = Boolean(ext.technicalApproved || s.isHomologatedTechnical || ext.homologationStatus === 'HOMOLOGADO');
    return legalOk && techOk;
  };

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (q) {
        const match =
          s.name.toLowerCase().includes(q) ||
          (s.taxId || '').toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      const isHom = isSupplierHomologated(s);
      if (statusFilter === 'homologados') return isHom;
      if (statusFilter === 'no_homologados') return !isHom;
      if (statusFilter === 'por_vencer') return hasExpiringSupport(s);
      return true;
    });
  }, [suppliers, searchQuery, statusFilter]);

  const handlePrintFcpr01 = (s: Partner) => {
    const ext = s as any;
    const supports = ext.supports || {};
    const fmtCot = (iso?: string) =>
      iso ? `${new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT` : 'Pendiente';
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`
      <html><head><title>Ficha FCPR01 - ${s.name}</title>
      <style>
        @page { margin: 15mm; }
        body { font-family: Arial, sans-serif; color: #0f172a; font-size: 12px; }
        h1 { font-size: 16px; margin: 0; color: #003650; }
        .hdr { border-bottom: 2px solid #003650; padding-bottom: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
      </style></head><body>
      <div class="hdr">
        <div><h1>INTECKNO S.A.S. — FICHA DE PROVEEDOR FCPR01</h1><div>Control de Homologación Legal y Técnica</div></div>
        <div><strong>Generado:</strong> ${fmtCot(new Date().toISOString())}</div>
      </div>
      <table>
        <tr><th>Razón Social</th><td>${s.name}</td><th>NIT / DV</th><td>${s.taxId || 'N/D'}${ext.dv ? `-${ext.dv}` : ''}</td></tr>
        <tr><th>Ciudad / País</th><td>${s.city || ''}, ${s.country || ''}</td><th>Línea de Suministro</th><td>${s.category || 'N/D'}</td></tr>
        <tr><th>Contacto Comercial</th><td>${ext.contactName || s.contactPerson || 'N/D'}</td><th>Email / Teléfono</th><td>${s.email || ''} · ${s.phone || ''}</td></tr>
        <tr><th>Régimen / CIIU</th><td>${ext.taxRegime || 'N/D'} · CIIU ${ext.ciiuCode || 'N/D'}</td><th>Correo DIAN</th><td>${ext.dianEmail || 'N/D'}</td></tr>
        <tr><th>Banco / Cuenta</th><td>${ext.bankName || 'N/D'} (${ext.accountType || ''}) ${ext.accountNumber || ''}</td><th>Condición Pago</th><td>${s.paymentTerms || 'N/D'}</td></tr>
      </table>
      <table>
        <thead><tr><th>Soporte Documental</th><th>Estado</th><th>Vencimiento</th></tr></thead>
        <tbody>
          <tr><td>RUT Actualizado</td><td>${supports.rut?.url ? 'Adjunto' : 'Pendiente'}</td><td>${supports.rut?.expiryDate || 'N/D'}</td></tr>
          <tr><td>Cámara de Comercio</td><td>${supports.camaraComercio?.url ? 'Adjunto' : 'Pendiente'}</td><td>${supports.camaraComercio?.expiryDate || 'N/D'}</td></tr>
          <tr><td>Certificación Bancaria</td><td>${supports.certBancaria?.url ? 'Adjunto' : 'Pendiente'}</td><td>${supports.certBancaria?.expiryDate || 'N/D'}</td></tr>
          <tr><td>SG-SST / ISO</td><td>${supports.sgsstIso?.url ? 'Adjunto' : 'Pendiente'}</td><td>${supports.sgsstIso?.expiryDate || 'N/D'}</td></tr>
        </tbody>
      </table>
      <table>
        <tr><th>Aprobado Legalmente por</th><td>${ext.legalApprovedBy || (s.isHomologatedLegal ? 'Aprobado' : 'Pendiente')} (${fmtCot(ext.legalApprovedAt)})</td></tr>
        <tr><th>Aprobado Técnicamente por</th><td>${ext.technicalApprovedBy || (s.isHomologatedTechnical ? 'Aprobado' : 'Pendiente')} (${fmtCot(ext.technicalApprovedAt)})</td></tr>
      </table>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#161920] rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Total Proveedores</div>
          <div className="text-2xl font-black text-[#F8FAFC] mt-1">{suppliers.length}</div>
        </div>
        <div className="bg-[#161920] rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">% Homologados</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            {suppliers.length === 0
              ? '0%'
              : `${Math.round(
                  (suppliers.filter((s) => isSupplierHomologated(s)).length / suppliers.length) *
                    100
                )}%`}
          </div>
        </div>
        <div className="bg-[#161920] rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Alertas de Vencimiento</div>
          <div className="text-2xl font-black text-amber-400 mt-1">
            {suppliers.filter((s) => hasExpiringSupport(s)).length}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#161920] rounded-xl p-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            placeholder="Buscar por Razón Social, NIT o Línea de Suministro..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#262B38] text-xs text-[#F8FAFC] focus:outline-hidden"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'todos', label: 'Todos' },
              { key: 'homologados', label: 'Homologados' },
              { key: 'no_homologados', label: 'No Homologados' },
              { key: 'por_vencer', label: 'Por Vencer < 30d' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                statusFilter === f.key
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <LightTable
        data={filteredSuppliers}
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
                  {(s as any).contactName || s.contactPerson
                    ? `Contacto: ${(s as any).contactName || s.contactPerson}`
                    : (s.phone || 'Sin contacto directo')}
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
              const ext = s as any;
              const legalOk = Boolean(ext.legalApproved || s.isHomologatedLegal || ext.homologationStatus === 'HOMOLOGADO');
              const techOk = Boolean(ext.technicalApproved || s.isHomologatedTechnical || ext.homologationStatus === 'HOMOLOGADO');
              const isFullyHomologated = legalOk && techOk;
              const badgeLabel = isFullyHomologated
                ? '✓ Homologado'
                : legalOk
                  ? 'Legal: OK | Técnica: Pend.'
                  : techOk
                    ? 'Legal: Pend. | Técnica: OK'
                    : 'No Homologado';
              const badgeCls = isFullyHomologated
                ? 'bg-emerald-100 text-emerald-900'
                : legalOk || techOk
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-rose-100 text-rose-900';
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all hover:scale-105 ${badgeCls}`}
                  >
                    {badgeLabel}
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
