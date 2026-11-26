import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Coins,
  FileSpreadsheet,
  Plus,
  BookOpenCheck,
} from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import {
  calculateColombiaPayrollRun,
  DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025,
} from '../engines/colombiaPayrollEngine';
import { postPayrollAccrualToCloud } from '../services/payrollAccountingService';
import { HrContractSettlementModal } from './HrContractSettlementModal';
import type { ArlRiskLevel, EmployeeRecord, PayrollRunRecord } from '../../../types';

export const HrPayrollTab: React.FC = () => {
  const {
    employees = [],
    projects = [],
    payrollRuns = [],
    contractSettlements = [],
    currentUser,
    savePayrollRun,
    approvePayrollRun,
    notify,
  } = useErp();

  const [periodMonth, setPeriodMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [workedDays, setWorkedDays] = useState<number>(30);
  const [overtimeHours, setOvertimeHours] = useState<number>(0);
  const [bonusesCOP, setBonusesCOP] = useState<number>(0);
  const [otherDeductionsCOP, setOtherDeductionsCOP] = useState<number>(0);
  const [arlRiskLevel, setArlRiskLevel] = useState<ArlRiskLevel>(3);
  const [isSettlementOpen, setIsSettlementOpen] = useState(false);
  const [settlementEmp, setSettlementEmp] = useState<EmployeeRecord | null>(null);

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || null,
    [employees, selectedEmpId]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const previewCalc = useMemo(() => {
    if (!selectedEmp) return null;
    const base = Number(selectedEmp.baseSalaryCOP || selectedEmp.monthlyBaseSalary || 0);
    return calculateColombiaPayrollRun(
      {
        baseSalaryCOP: base,
        workedDays,
        overtimeHours: overtimeHours > 0 ? { diurnaExtraHours: overtimeHours } : undefined,
        bonusesAndOthersCOP: bonusesCOP,
        otherDeductionsCOP,
        arlRiskLevel,
      },
      DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025
    );
  }, [selectedEmp, workedDays, overtimeHours, bonusesCOP, otherDeductionsCOP, arlRiskLevel]);

  const handleCreatePayrollRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp || !previewCalc) return;

    const baseSalaryCOP = Number(selectedEmp.baseSalaryCOP || selectedEmp.monthlyBaseSalary || 0);
    if (baseSalaryCOP <= 0) {
      notify('warning', 'Salario Faltante', 'El colaborador debe tener salario base registrado para liquidar nómina.');
      return;
    }

    const runId = `NOM-${periodMonth}-${selectedEmp.id}`;
    const accrualDate = `${periodMonth}-28`;

    let journalEntryId = '';
    try {
      const journalEntry = await postPayrollAccrualToCloud(
        {
          sourceId: runId,
          entryNumber: `NOM-${periodMonth.replace('-', '')}-${selectedEmp.documentId || selectedEmp.id}`,
          date: accrualDate,
          periodKey: periodMonth,
          periodType: 'mensual',
          employeeName: selectedEmp.name,
          employeeDocument: selectedEmp.documentId || '',
          isDirectProjectLabor: Boolean(selectedProject),
          projectId: selectedProject?.id,
          costCenter: selectedProject?.code,
          salaryAndExtrasCOP:
            previewCalc.earnings.proportionalSalaryCOP +
            previewCalc.earnings.overtimeAndSurchargesCOP +
            previewCalc.earnings.bonusesAndOthersCOP,
          transportAllowanceCOP: previewCalc.earnings.transportAllowanceCOP,
          employerSocialSecurityAndParafiscalesCOP: previewCalc.employerContributions.totalEmployerCOP,
          provisionsCOP: previewCalc.provisions.totalProvisionsCOP,
          netPayCOP: previewCalc.netPayCOP,
          healthAndPensionPayableCOP:
            previewCalc.deductions.healthCOP +
            previewCalc.deductions.pensionCOP +
            previewCalc.deductions.fspCOP +
            previewCalc.employerContributions.healthCOP +
            previewCalc.employerContributions.pensionCOP,
          arlAndParafiscalesPayableCOP:
            previewCalc.employerContributions.arlCOP +
            previewCalc.employerContributions.ccfCOP +
            previewCalc.employerContributions.senaCOP +
            previewCalc.employerContributions.icbfCOP,
          withholdingTaxCOP: previewCalc.deductions.withholdingTaxCOP,
          otherDeductionsCOP: previewCalc.deductions.otherDeductionsCOP,
          provisionsPayableCOP: previewCalc.provisions.totalProvisionsCOP,
          createdBy: currentUser?.id || 'rrhh',
        },
        currentUser?.id || 'rrhh'
      );
      journalEntryId = journalEntry.id;
    } catch (err) {
      notify(
        'urgent',
        'Error al Contabilizar Nómina',
        err instanceof Error ? err.message : 'No se pudo generar el asiento contable de nómina.'
      );
      return;
    }

    const newRun: PayrollRunRecord = {
      id: runId,
      periodMonth,
      periodStart: `${periodMonth}-01`,
      periodEnd: `${periodMonth}-30`,
      employeeId: selectedEmp.id,
      employeeName: selectedEmp.name,
      employeeDocument: selectedEmp.documentId || '',
      contractType: selectedEmp.contractType,
      workedDays,
      baseSalaryCOP,
      hourlyRateCOP: previewCalc.hourlyRateCOP,
      earnings: previewCalc.earnings,
      deductions: previewCalc.deductions,
      employerContributions: previewCalc.employerContributions,
      provisions: previewCalc.provisions,
      netPayCOP: previewCalc.netPayCOP,
      totalCompanyCostCOP: previewCalc.totalCompanyCostCOP,
      status: 'borrador',
      journalEntryId,
      ...(selectedProject ? { projectId: selectedProject.id, costCenter: selectedProject.code } : {}),
      createdBy: currentUser?.id || 'rrhh',
      createdAt: new Date().toISOString(),
    };

    savePayrollRun(newRun);
    setOvertimeHours(0);
    setBonusesCOP(0);
    setOtherDeductionsCOP(0);
  };

  const totalNetRuns = useMemo(
    () => payrollRuns.reduce((sum, r) => sum + (Number(r.netPayCOP) || 0), 0),
    [payrollRuns]
  );
  const totalCompanyCost = useMemo(
    () => payrollRuns.reduce((sum, r) => sum + (Number(r.totalCompanyCostCOP) || 0), 0),
    [payrollRuns]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Coins size={17} className="text-[#00668F]" />
            Nómina Mensual, PILA, Provisiones y Causación Contable
          </h3>
          <p className="text-xs text-slate-500">
            Cálculo oficial Colombia (Ley 2101 / Art. 114-1 ET / Art. 383 ET) con causación automática PUC.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSettlementEmp(selectedEmp);
            setIsSettlementOpen(true);
          }}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <FileSpreadsheet size={14} /> Liquidación de Contrato
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Corridas Registradas</span>
          <p className="text-xl font-extrabold text-slate-900 mt-1">{payrollRuns.length}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Neto a Pagar Acumulado</span>
          <p className="text-xl font-extrabold text-[#00668F] mt-1">{formatCOP(totalNetRuns)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Costo Total Empresa (PILA + Prov.)</span>
          <p className="text-xl font-extrabold text-slate-900 mt-1">{formatCOP(totalCompanyCost)}</p>
        </div>
      </div>

      <form onSubmit={handleCreatePayrollRun} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Período (Mes)</label>
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Colaborador</label>
            <CreatableSelect
              options={employees.map((e) => ({ value: e.id, label: `${e.name} — ${formatCOP(e.baseSalaryCOP || e.monthlyBaseSalary || 0)}` }))}
              value={selectedEmpId}
              onChange={(val) => setSelectedEmpId(val)}
              placeholder="Seleccionar colaborador..."
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Centro de Costos / Proyecto (Opcional)</label>
            <CreatableSelect
              options={projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
              value={selectedProjectId}
              onChange={(val) => setSelectedProjectId(val)}
              placeholder="Administración general..."
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Días Trabajados</label>
            <input
              type="number"
              min={1}
              max={30}
              value={workedDays || ''}
              placeholder="30"
              onChange={(e) => setWorkedDays(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">H. Extras Diurnas</label>
            <input
              type="number"
              min={0}
              value={overtimeHours || ''}
              placeholder="0"
              onChange={(e) => setOvertimeHours(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Bonos / Otros (COP)</label>
            <input
              type="number"
              min={0}
              value={bonusesCOP || ''}
              placeholder="0"
              onChange={(e) => setBonusesCOP(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Otras Deducciones</label>
            <input
              type="number"
              min={0}
              value={otherDeductionsCOP || ''}
              placeholder="0"
              onChange={(e) => setOtherDeductionsCOP(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Riesgo ARL</label>
            <select
              value={arlRiskLevel}
              onChange={(e) => setArlRiskLevel(Number(e.target.value) as ArlRiskLevel)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
            >
              <option value={1}>Nivel I (0.522%)</option>
              <option value={2}>Nivel II (1.044%)</option>
              <option value={3}>Nivel III (2.436%)</option>
              <option value={4}>Nivel IV (4.350%)</option>
              <option value={5}>Nivel V (6.960%)</option>
            </select>
          </div>
        </div>

        {previewCalc && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4">
              <span>Devengado: <strong>{formatCOP(previewCalc.earnings.totalAccruedCOP)}</strong></span>
              <span>Deducciones: <strong>{formatCOP(previewCalc.deductions.totalDeductionsCOP)}</strong></span>
              <span>Neto: <strong className="text-[#00668F]">{formatCOP(previewCalc.netPayCOP)}</strong></span>
              <span>PILA + Prov.: <strong>{formatCOP(previewCalc.employerContributions.totalEmployerCOP + previewCalc.provisions.totalProvisionsCOP)}</strong></span>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Liquidar y Causar Contabilidad
            </button>
          </div>
        )}
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {payrollRuns.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            <Calculator size={28} className="mx-auto mb-2 text-slate-300" />
            No hay corridas de nómina registradas. Selecciona un colaborador arriba para liquidar y causar contablemente.
          </div>
        ) : (
          <table className="w-full text-xs table-fixed">
            <colgroup>
              <col className="w-1/6" />
              <col className="w-1/4" />
              <col className="w-1/6" />
              <col className="w-1/6" />
              <col className="w-1/6" />
              <col className="w-1/6" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="p-3 text-left">Período</th>
                <th className="p-3 text-left">Colaborador</th>
                <th className="p-3 text-right">Devengado</th>
                <th className="p-3 text-right">Neto a Pagar</th>
                <th className="p-3 text-center">Estado / PUC</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {payrollRuns.map((run) => (
                <tr key={run.id} className="border-b border-slate-100">
                  <td className="p-3 font-bold text-slate-800">{run.periodMonth}</td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{run.employeeName}</div>
                    <div className="text-[11px] text-slate-500">{run.costCenter || 'Administración'}</div>
                  </td>
                  <td className="p-3 text-right">{formatCOP(run.earnings.totalAccruedCOP)}</td>
                  <td className="p-3 text-right font-bold text-[#00668F]">{formatCOP(run.netPayCOP)}</td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${run.status === 'aprobada' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {run.status}
                    </span>
                    {run.journalEntryId && (
                      <div className="text-[10px] text-emerald-700 flex items-center justify-center gap-0.5 mt-0.5">
                        <BookOpenCheck size={11} /> Causada
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    {run.status === 'borrador' && (
                      <button
                        type="button"
                        onClick={() => approvePayrollRun(run.id, currentUser?.name || 'Gerencia')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 size={12} /> Aprobar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {contractSettlements.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <h4 className="text-xs font-bold text-slate-800 mb-2">Liquidaciones de Contrato Registradas ({contractSettlements.length})</h4>
          <div className="space-y-2">
            {contractSettlements.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="font-bold text-slate-900">{s.employeeName}</span>
                  <span className="text-slate-500 ml-2">Retiro: {s.terminationDate} ({s.terminationReason})</span>
                </div>
                <span className="font-extrabold text-[#00668F]">{formatCOP(s.netSettlementCOP)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <HrContractSettlementModal
        isOpen={isSettlementOpen}
        onClose={() => setIsSettlementOpen(false)}
        initialEmployee={settlementEmp}
      />
    </div>
  );
};
