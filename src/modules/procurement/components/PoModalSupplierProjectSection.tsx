import React from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { formatCOP } from '../../../core/services/trmService';
import type { Partner, Project } from '../../../types';
import type { ComplianceGateResult } from '../../../core/services/complianceGateService';

interface Props {
  partners: Partner[];
  projects: Project[];
  selectedSupplierId: string;
  setSelectedSupplierId: (val: string) => void;
  selectedSupplier?: Partner;
  supplierComplianceGate: ComplianceGateResult | null;
  selectedProjectId: string;
  setSelectedProjectId: (val: string) => void;
  selectedProject?: Project;
  availableBudget: number;
  totalAmountCOP: number;
  newProjectExpenseRatio: number;
  isBudgetOverdrawn: boolean;
  onNavigateToCompliance: () => void;
}

export const PoModalSupplierProjectSection: React.FC<Props> = ({
  partners,
  projects,
  selectedSupplierId,
  setSelectedSupplierId,
  selectedSupplier,
  supplierComplianceGate,
  selectedProjectId,
  setSelectedProjectId,
  selectedProject,
  availableBudget,
  totalAmountCOP,
  newProjectExpenseRatio,
  isBudgetOverdrawn,
  onNavigateToCompliance,
}) => (
  <>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#161920]  ">
      <div>
        <label className="block font-bold text-[#F8FAFC] mb-1">Proveedor de la Orden *</label>
        <CreatableSelect
          options={partners
            .filter((p) => ['supplier', 'both', 'proveedor', 'ambos'].includes(String(p.type || '').toLowerCase()) && !(p as any).isDeleted)
            .map((p) => {
              const ext = p as any;
              const isHom = Boolean((ext.legalApproved || p.isHomologatedLegal) && (ext.technicalApproved || p.isHomologatedTechnical)) || ext.homologationStatus === 'HOMOLOGADO';
              return {
                id: p.id,
                name: `${p.name} ${isHom ? '✓ (Homologado)' : '⚠ (No Homologado)'}`,
                code: p.taxId || p.id,
              };
            })}
          value={selectedSupplierId}
          onChange={(val) => setSelectedSupplierId(val)}
          placeholder="Seleccionar o buscar proveedor registrado..."
        />

        {selectedSupplierId && (
          <div className="mt-1.5">
            {supplierComplianceGate?.allowed ? (
              <span className="inline-flex rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Cumplimiento OK
              </span>
            ) : (
              <span className="inline-flex rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                Cumplimiento Bloqueado
              </span>
            )}
          </div>
        )}
        {selectedSupplierId && supplierComplianceGate && !supplierComplianceGate.allowed && (
          <div className="mt-2 p-2.5 rounded-xl bg-rose-50  -rose-300 text-rose-900 text-xs space-y-1.5">
            <div className="flex items-start gap-2 font-bold">
              <ShieldAlert size={15} className="text-rose-600 shrink-0 mt-0.5" />
              <span>Bloqueo SAGRILAFT/PTEE: {supplierComplianceGate.reason}</span>
            </div>
            <button
              type="button"
              onClick={onNavigateToCompliance}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px] cursor-pointer"
            >
              <ShieldCheck size={13} />
              Ir a Cumplimiento SAGRILAFT
            </button>
          </div>
        )}
      </div>

      <div>
        <label className="block font-bold text-[#F8FAFC] mb-1">
          Proyecto / Centro de Costos Imputado * (1 Proyecto = 1 Centro de Costos)
        </label>
        <CreatableSelect
          options={projects.map((p) => ({
            id: p.id,
            name: `${p.code} — ${p.name} (${p.clientName})`,
            code: p.code,
          }))}
          value={selectedProjectId}
          onChange={(val) => setSelectedProjectId(val)}
          placeholder="Seleccionar o buscar proyecto..."
        />

        <div className="mt-2 p-2.5 rounded-lg bg-[#1E222B]   flex items-center justify-between">
          <div>
            <span className="text-[10px] text-[#94A3B8] uppercase font-bold block">Saldo Disponible del Proyecto</span>
            <span className={`font-mono font-black ${availableBudget < totalAmountCOP ? 'text-rose-600' : 'text-emerald-700'}`}>
              {formatCOP(availableBudget)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-[#94A3B8] uppercase font-bold block">Ejecución Proyectada</span>
            <span className={`font-mono font-bold ${isBudgetOverdrawn ? 'text-rose-600' : 'text-[#F8FAFC]'}`}>
              {newProjectExpenseRatio.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>
    </div>

    {isBudgetOverdrawn && (
      <div className="p-3.5 rounded-xl -2 -rose-400 bg-rose-50 space-y-1.5">
        <div className="flex items-center gap-2 font-black text-rose-900 text-xs">
          <ShieldAlert size={16} /> Bloqueo Poka-Yoke: Presupuesto Sobregirado (&gt;100%)
        </div>
        <p className="text-rose-700 text-[11px]">
          Esta compra de {formatCOP(totalAmountCOP)} supera el presupuesto autorizado del proyecto {selectedProject?.code || ''}.
          Se requiere tramitar una Orden de Cambio aprobada en el proyecto antes de emitir la OC.
        </p>
      </div>
    )}
  </>
);
