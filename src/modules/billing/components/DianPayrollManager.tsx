import React, { useEffect, useState } from 'react';
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  Plus,
  DollarSign,
  Calendar,
  Sparkles,
  Info,
  Trash2,
} from 'lucide-react';
import { DianPayrollDocument } from '../../../types';
import { DianPayrollService } from '../../hr/services/dianPayrollService';
import { LightTable } from '../../../components/ui/LightTable';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { useErp } from '../../../core/storage/erpStore';
import {
  calculateColombiaPayrollRun,
  DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025,
} from '../../hr/engines/colombiaPayrollEngine';
import { postPayrollAccrualToCloud } from '../../hr/services/payrollAccountingService';

export const DianPayrollManager: React.FC = () => {
  const { users, employees, payrollRuns = [], currentUser, notify } = useErp();
  const [payrollRecords, setPayrollRecords] = useState<DianPayrollDocument[]>(() =>
    DianPayrollService.getPayrollRecords()
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DianPayrollDocument | null>(null);

  // Combinar colaboradores de sistema y empleados de nómina/RRHH
  const staffPool = React.useMemo(() => {
    const map = new Map<string, { name: string; documentId: string; salary: number }>();
    (users || []).forEach((u) => {
      if (u.name) {
        map.set(u.name.toLowerCase(), {
          name: u.name,
          documentId: u.nationalId || (u as any).documentNumber || '',
          salary: 0,
        });
      }
    });
    (employees || []).forEach((emp) => {
      const empName = emp.fullName || emp.name;
      if (empName) {
        const existing = map.get(empName.toLowerCase());
        map.set(empName.toLowerCase(), {
          name: empName,
          documentId: emp.documentId || existing?.documentId || '',
          salary: emp.monthlyBaseSalary || emp.baseSalaryCOP || existing?.salary || 0,
        });
      }
    });
    return Array.from(map.values());
  }, [users, employees]);

  // Formulario nuevo comprobante de nómina
  const [employeeName, setEmployeeName] = useState('');
  const [employeeDocumentNumber, setEmployeeDocumentNumber] = useState('');
  const [basicSalary, setBasicSalary] = useState(0);
  const [overtime, setOvertime] = useState(0);
  const [periodMonth, setPeriodMonth] = useState(() => new Date().toISOString().slice(0, 7));

  useEffect(() => {
    const unsub = DianPayrollService.subscribePayrollRecords((records) => {
      setPayrollRecords(records);
    });
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // Cálculos dinámicos oficiales (ColombiaPayrollParameters / Motor Nómina)
  const payrollPreview = React.useMemo(
    () =>
      calculateColombiaPayrollRun(
        {
          baseSalaryCOP: basicSalary,
          workedDays: 30,
          overtimeAndSurchargesCOP: overtime,
        },
        DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025
      ),
    [basicSalary, overtime]
  );

  const transportAllowance = payrollPreview.earnings.transportAllowanceCOP;
  const healthDeduction = payrollPreview.deductions.healthCOP;
  const pensionDeduction = payrollPreview.deductions.pensionCOP;
  const totalDevengado = payrollPreview.earnings.totalAccruedCOP;
  const totalDeducciones = payrollPreview.deductions.totalDeductionsCOP;
  const netPay = payrollPreview.netPayCOP;

  const approvedPayrollRuns = React.useMemo(
    () => payrollRuns.filter((r) => r.status === 'aprobada'),
    [payrollRuns]
  );

  const handleTransmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeName || !employeeDocumentNumber) return;

    if (totalDevengado > 0) {
      try {
        await postPayrollAccrualToCloud(
          {
            sourceId: `${periodMonth}:${employeeDocumentNumber}`,
            entryNumber: `NE-${periodMonth}-${employeeDocumentNumber}`,
            date: `${periodMonth}-28`,
            periodKey: periodMonth,
            periodType: 'mensual',
            employeeName,
            employeeDocument: employeeDocumentNumber,
            salaryAndExtrasCOP: basicSalary + overtime,
            transportAllowanceCOP: transportAllowance,
            employerSocialSecurityAndParafiscalesCOP:
              payrollPreview.employerContributions.totalEmployerCOP,
            provisionsCOP: payrollPreview.provisions.totalProvisionsCOP,
            netPayCOP: netPay,
            healthAndPensionPayableCOP:
              healthDeduction +
              pensionDeduction +
              payrollPreview.deductions.fspCOP +
              payrollPreview.employerContributions.healthCOP +
              payrollPreview.employerContributions.pensionCOP,
            arlAndParafiscalesPayableCOP:
              payrollPreview.employerContributions.arlCOP +
              payrollPreview.employerContributions.ccfCOP +
              payrollPreview.employerContributions.senaCOP +
              payrollPreview.employerContributions.icbfCOP,
            withholdingTaxCOP: payrollPreview.deductions.withholdingTaxCOP,
            otherDeductionsCOP: 0,
            provisionsPayableCOP: payrollPreview.provisions.totalProvisionsCOP,
            createdBy: currentUser?.id || 'dian_payroll',
          },
          currentUser?.id || 'dian_payroll'
        );
      } catch (err) {
        notify?.(
          'urgent',
          'Período Contable Cerrado',
          err instanceof Error ? err.message : 'No se pudo contabilizar la nómina electrónica.'
        );
        return;
      }
    }

    await DianPayrollService.transmitPayroll({
      periodMonth,
      employeeName,
      employeeDocumentNumber,
      basicSalary,
      transportAllowance,
      overtimeAndBonuses: overtime,
      healthDeduction,
      pensionDeduction,
      otherDeductions: payrollPreview.deductions.fspCOP + payrollPreview.deductions.withholdingTaxCOP,
    });

    setPayrollRecords(DianPayrollService.getPayrollRecords());
    setIsModalOpen(false);
    setEmployeeName('');
    setEmployeeDocumentNumber('');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Banner Nómina Electrónica Res. 000013/2021 */}
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <ShieldCheck size={24} className="text-emerald-700 shrink-0" />
          <div>
            <strong className="block font-bold">
              Documento Soporte de Pago de Nómina Electrónica (Resolución DIAN 000013/2021):
            </strong>
            <span>
              Transmisión obligatoria dentro de los primeros 10 días del mes siguiente. Genera CUNE y constituye
              el único soporte válido para deducción de costos laborales y parafiscales en Renta.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
        >
          <Plus size={14} />
          <span>Transmitir Nómina Electrónica (DNE)</span>
        </button>
      </div>

      {approvedPayrollRuns.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-sky-900">
            Corridas Aprobadas desde RRHH listas para transmitir ({approvedPayrollRuns.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {approvedPayrollRuns.slice(0, 4).map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => {
                  setPeriodMonth(run.periodMonth);
                  setEmployeeName(run.employeeName);
                  setEmployeeDocumentNumber(run.employeeDocument);
                  setBasicSalary(run.baseSalaryCOP);
                  setOvertime(run.earnings.overtimeAndSurchargesCOP + run.earnings.bonusesAndOthersCOP);
                  setIsModalOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-sky-900 font-bold hover:bg-sky-100 cursor-pointer"
              >
                {run.employeeName} ({run.periodMonth})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tabla de Nómina Electrónica */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Comprobantes de Nómina Electrónica Transmitidos
            </h3>
            <p className="text-xs text-gray-400">
              Validación individual por empleado con devengados, deducciones y CUNE
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            Comprobantes Validados: {payrollRecords.length}
          </div>
        </div>

        <LightTable
          data={payrollRecords}
          keyExtractor={(r) => r.id}
          columns={[
            {
              key: 'employee',
              header: 'Colaborador',
              render: (r) => (
                <div>
                  <div className="font-extrabold text-gray-900 text-xs">{r.employeeName}</div>
                  <div className="text-[10px] text-slate-400">
                    CC {r.employeeDocument} | {r.prefix}-{r.consecutive}
                  </div>
                </div>
              ),
            },
            {
              key: 'period',
              header: 'Periodo Liquidado',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-bold text-[#00668F]">{r.periodStart} a {r.periodEnd}</div>
                  <div className="text-[11px] text-gray-400">Liquidación: {r.settlementDate}</div>
                </div>
              ),
            },
            {
              key: 'devengados',
              header: 'Devengados',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-bold text-gray-800">
                    ${r.totalAccrued.toLocaleString('es-CO')}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Básico: ${r.basicSalary.toLocaleString('es-CO')}
                  </div>
                  {r.transportAllowance > 0 && (
                    <div className="text-[10px] text-emerald-600">
                      + Aux. Transp: ${r.transportAllowance.toLocaleString('es-CO')}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'deducciones',
              header: 'Deducciones SS',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-bold text-rose-600">
                    -${r.totalDeductions.toLocaleString('es-CO')}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Salud 4%: -${r.healthDeduction.toLocaleString('es-CO')}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Pensión 4%: -${r.pensionDeduction.toLocaleString('es-CO')}
                  </div>
                </div>
              ),
            },
            {
              key: 'net',
              header: 'Neto a Pagar',
              render: (r) => (
                <div className="font-black text-emerald-700 text-xs">
                  ${r.netPaid.toLocaleString('es-CO')}
                </div>
              ),
            },
            {
              key: 'cune',
              header: 'CUNE & Validación DIAN',
              render: (r) => (
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={11} /> {r.dianStatus.toUpperCase()}
                  </span>
                  <div
                    className="text-[9px] font-mono text-gray-400 truncate max-w-[130px]"
                    title={`CUNE: ${r.cune}`}
                  >
                    CUNE: {r.cune.slice(0, 16)}...
                  </div>
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Acciones',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(r)}
                  title="Eliminar comprobante"
                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 text-xs transition-colors cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              ),
            },
          ]}
        />
      </div>

      {/* Modal Transmisión de Nómina */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in zoom-in-95 duration-150">
          <div className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                  <Users size={18} />
                </span>
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    Transmitir Nómina Electrónica Individual
                  </h3>
                  <p className="text-xs text-gray-500">Cálculo legal automático con CUNE SHA-384</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center shrink-0 aspect-square cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleTransmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Periodo Liquidado</label>
                  <input
                    type="month"
                    value={periodMonth}
                    onChange={(e) => setPeriodMonth(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-bold focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Cédula del Colaborador</label>
                  <input
                    type="text"
                    required
                    value={employeeDocumentNumber}
                    onChange={(e) => setEmployeeDocumentNumber(e.target.value)}
                    placeholder="Ej. 1017892345"
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-bold focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Nombres y Apellidos del Colaborador</label>
                <CreatableSelect
                  value={employeeName}
                  onChange={(val) => {
                    setEmployeeName(val);
                    const found = staffPool.find((u) => u.name.toLowerCase() === val.toLowerCase());
                    if (found) {
                      if (found.documentId) setEmployeeDocumentNumber(found.documentId);
                      if (found.salary > 0) setBasicSalary(found.salary);
                    }
                  }}
                  options={staffPool.map((u) => u.name)}
                  placeholder="Seleccionar o escribir colaborador..."
                  isClearable={true}
                  allowCustomText={true}
                  inputClassName="w-full p-2.5 rounded-xl border border-gray-200 font-bold focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Salario Básico (COP)</label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    required
                    value={basicSalary || ''}
                    placeholder="0"
                    onChange={(e) => setBasicSalary(Number(e.target.value) || 0)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-bold focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Horas Extras / Bonificaciones</label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={overtime || ''}
                    placeholder="0"
                    onChange={(e) => setOvertime(Number(e.target.value) || 0)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-bold focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              {/* Previsualización del Desglose Legal */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex justify-between text-slate-600 font-medium">
                  <span>Devengado Total:</span>
                  <span className="font-bold">${totalDevengado.toLocaleString('es-CO')}</span>
                </div>
                <div className="flex justify-between text-rose-600 text-[11px]">
                  <span>Salud (4%) + Pensión (4%):</span>
                  <span>-${totalDeducciones.toLocaleString('es-CO')}</span>
                </div>
                <div className="flex justify-between font-extrabold text-emerald-800 border-t border-slate-200 pt-1 text-sm">
                  <span>Neto Liquidado a Pagar:</span>
                  <span>${netPay.toLocaleString('es-CO')}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles size={14} />
                  <span>Transmitir Nómina a DIAN</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        title="Eliminar Comprobante de Nómina Electrónica"
        message={
          deleteTarget
            ? `¿Estás seguro de eliminar el comprobante ${deleteTarget.prefix}-${deleteTarget.consecutive} de "${deleteTarget.employeeName}"?`
            : ''
        }
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            const updated = await DianPayrollService.deletePayrollRecord(deleteTarget.id);
            setPayrollRecords(updated);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
