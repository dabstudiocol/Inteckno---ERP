import React, { useMemo, useState } from 'react';
import { X, FileCheck2, Calculator } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import {
  calculateContractSettlement,
  DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025,
} from '../engines/colombiaPayrollEngine';
import type {
  ColombianContractType,
  ContractSettlementRecord,
  ContractTerminationReason,
  EmployeeRecord,
} from '../../../types';

interface HrContractSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEmployee?: EmployeeRecord | null;
}

const TERMINATION_REASONS: Array<{ value: ContractTerminationReason; label: string }> = [
  { value: 'renuncia', label: 'Renuncia Voluntaria' },
  { value: 'mutuo_acuerdo', label: 'Mutuo Acuerdo' },
  { value: 'terminacion_obra_o_plazo', label: 'Terminación de Obra o Plazo Fijo' },
  { value: 'sin_justa_causa', label: 'Despido Sin Justa Causa (Art. 64 CST)' },
  { value: 'con_justa_causa', label: 'Terminación Con Justa Causa' },
];

export const HrContractSettlementModal: React.FC<HrContractSettlementModalProps> = ({
  isOpen,
  onClose,
  initialEmployee,
}) => {
  const { employees = [], currentUser, saveContractSettlement } = useErp();

  const [selectedEmpId, setSelectedEmpId] = useState(initialEmployee?.id || '');
  const [terminationDate, setTerminationDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [terminationReason, setTerminationReason] = useState<ContractTerminationReason>('mutuo_acuerdo');
  const [workedDaysTotal, setWorkedDaysTotal] = useState<number>(0);
  const [pendingVacationDays, setPendingVacationDays] = useState<number>(0);
  const [remainingFixedTermDays, setRemainingFixedTermDays] = useState<number>(0);
  const [pendingSalaryCOP, setPendingSalaryCOP] = useState<number>(0);
  const [deductionsCOP, setDeductionsCOP] = useState<number>(0);
  const [isIntegralSalary, setIsIntegralSalary] = useState(false);

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || initialEmployee || null,
    [employees, selectedEmpId, initialEmployee]
  );

  const baseSalaryCOP = Number(selectedEmp?.baseSalaryCOP || selectedEmp?.monthlyBaseSalary || 0);
  const contractType: ColombianContractType = selectedEmp?.contractType || 'termino_indefinido';

  const result = useMemo(
    () =>
      calculateContractSettlement(
        {
          contractType,
          baseSalaryCOP,
          workedDaysTotal,
          pendingVacationDays,
          remainingFixedTermDays,
          pendingSalaryCOP,
          deductionsCOP,
          terminationReason,
          isIntegralSalary,
        },
        DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025
      ),
    [
      contractType,
      baseSalaryCOP,
      workedDaysTotal,
      pendingVacationDays,
      remainingFixedTermDays,
      pendingSalaryCOP,
      deductionsCOP,
      terminationReason,
      isIntegralSalary,
    ]
  );

  if (!isOpen) return null;

  const employeeOptions = employees.map((e) => ({
    value: e.id,
    label: `${e.name} (${e.documentId || 'Sin Doc'})`,
  }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    const record: ContractSettlementRecord = {
      id: `LIQ-${selectedEmp.id}-${terminationDate}`,
      employeeId: selectedEmp.id,
      employeeName: selectedEmp.name,
      employeeDocument: selectedEmp.documentId || '',
      contractType,
      hireDate: selectedEmp.hireDate || terminationDate,
      terminationDate,
      terminationReason,
      baseSalaryCOP,
      transportAllowanceCOP: result.transportAllowanceCOP,
      workedDaysTotal,
      pendingVacationDays,
      cesantiasCOP: result.cesantiasCOP,
      interesesCesantiasCOP: result.interesesCesantiasCOP,
      primaCOP: result.primaCOP,
      vacacionesCOP: result.vacacionesCOP,
      indemnizacionArt64COP: result.indemnizacionArt64COP,
      pendingSalaryCOP,
      deductionsCOP,
      netSettlementCOP: result.netSettlementCOP,
      status: 'borrador',
      createdBy: currentUser?.id || 'rrhh',
      createdAt: new Date().toISOString(),
    };
    saveContractSettlement(record);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
        <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator size={18} className="text-sky-300" />
            <div>
              <h3 className="text-sm font-bold">Liquidación Definitiva de Contrato (CST)</h3>
              <p className="text-[11px] text-slate-300">Cesantías, intereses, prima, vacaciones e indemnización Art. 64</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Colaborador</label>
              <CreatableSelect
                options={employeeOptions}
                value={selectedEmp?.id || ''}
                onChange={(val) => setSelectedEmpId(val)}
                placeholder="Seleccionar colaborador..."
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Motivo de Terminación</label>
              <CreatableSelect
                options={TERMINATION_REASONS}
                value={terminationReason}
                onChange={(val) => setTerminationReason((val as ContractTerminationReason) || 'mutuo_acuerdo')}
                placeholder="Seleccionar motivo..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fecha de Retiro</label>
              <input
                type="date"
                value={terminationDate}
                onChange={(e) => setTerminationDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Días Laborados Totales</label>
              <input
                type="number"
                min={0}
                value={workedDaysTotal || ''}
                placeholder="0"
                onChange={(e) => setWorkedDaysTotal(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Días Vacaciones Pendientes</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={pendingVacationDays || ''}
                placeholder="0"
                onChange={(e) => setPendingVacationDays(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Salario Pendiente (COP)</label>
              <input
                type="number"
                min={0}
                value={pendingSalaryCOP || ''}
                placeholder="0"
                onChange={(e) => setPendingSalaryCOP(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Deducciones / Préstamos (COP)</label>
              <input
                type="number"
                min={0}
                value={deductionsCOP || ''}
                placeholder="0"
                onChange={(e) => setDeductionsCOP(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            {(contractType === 'termino_fijo' || contractType === 'obra_labor') &&
            terminationReason === 'sin_justa_causa' ? (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Días Faltantes Contrato</label>
                <input
                  type="number"
                  min={0}
                  value={remainingFixedTermDays || ''}
                  placeholder="0"
                  onChange={(e) => setRemainingFixedTermDays(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            ) : (
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isIntegralSalary}
                    onChange={(e) => setIsIntegralSalary(e.target.checked)}
                  />
                  Salario Integral
                </label>
              </div>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-[11px] text-slate-500 block">Salario Base</span>
              <span className="font-bold text-slate-900">{formatCOP(baseSalaryCOP)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Cesantías</span>
              <span className="font-bold text-slate-900">{formatCOP(result.cesantiasCOP)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Intereses Cesantías</span>
              <span className="font-bold text-slate-900">{formatCOP(result.interesesCesantiasCOP)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Prima de Servicios</span>
              <span className="font-bold text-slate-900">{formatCOP(result.primaCOP)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Vacaciones</span>
              <span className="font-bold text-slate-900">{formatCOP(result.vacacionesCOP)}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Indemnización Art. 64</span>
              <span className="font-bold text-amber-700">{formatCOP(result.indemnizacionArt64COP)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#0B1E38] text-white px-4 py-3 rounded-xl">
            <span className="font-bold uppercase tracking-wide text-[11px]">Neto a Liquidar</span>
            <span className="text-base font-extrabold">{formatCOP(result.netSettlementCOP)}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!selectedEmp}
              className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] disabled:opacity-50 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 size={14} /> Guardar Liquidación
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
