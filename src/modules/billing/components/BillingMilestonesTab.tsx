import React from 'react';
import { useErp } from '../../../core/storage/erpStore';
import {
  Clock,
  CheckCircle2,
  DollarSign,
  Plus,
  ArrowRight,
  FileCheck2,
  Trash2,
} from 'lucide-react';
import type { BillingMilestone, Project } from '../../../types';
import { formatCOP } from '../../../core/services/trmService';
import { LightTable } from '../../../components/ui/LightTable';
import { BusinessRulesEngine } from '../../../core/rules/businessRules';
import { DataOriginTooltip } from '../../../components/common/DataOriginTooltip';

interface BillingMilestonesTabProps {
  mode: 'milestones' | 'acts';
  milestones: BillingMilestone[];
  projects: Project[];
  currentTrm: number;
  onOpenNewMilestone: () => void;
  onSignMilestoneAct: (id: string) => void;
  onOpenActSigningModal: (m: BillingMilestone) => void;
  onOpenInvoiceModal: (m: BillingMilestone) => void;
  onOpenPaymentModal: (m: BillingMilestone) => void;
  onDeleteMilestone: (m: BillingMilestone) => void;
  onNavigateProjectCosts: (projectId: string) => void;
}

export const BillingMilestonesTab: React.FC<BillingMilestonesTabProps> = ({
  mode,
  milestones,
  projects,
  currentTrm,
  onOpenNewMilestone,
  onSignMilestoneAct,
  onOpenActSigningModal,
  onOpenInvoiceModal,
  onOpenPaymentModal,
  onDeleteMilestone,
  onNavigateProjectCosts,
}) => {
  const { navigateWithContext } = useErp();
  if (mode === 'acts') {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950 text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <FileCheck2 size={24} className="text-[#00668F] shrink-0" />
            <div>
              <strong className="block font-bold">Firma Electrónica & Validez Jurídica de Actas:</strong>
              <span>
                Cada hito contractual ejecutado requiere la suscripción de un Acta de Recibo Parcial o Final por parte
                de la Interventoría del cliente. La firma electrónica certificada inicia la cuenta regresiva improrrogable
                de 48 horas para facturación DIAN.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[11px]">
              {milestones.filter((m) => m.acceptanceActSigned).length} Actas Firmadas
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold text-[11px]">
              {milestones.filter((m) => !m.acceptanceActSigned).length} Por Firmar
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Actas Contractuales de Aceptación y Entrega</h3>
              <p className="text-xs text-gray-400">Control de firmas y trazabilidad de entrega técnica</p>
            </div>
            <button
              type="button"
              onClick={onOpenNewMilestone}
              className="px-3.5 py-1.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus size={13} />
              <span>Nuevo Hito / Acta</span>
            </button>
          </div>

          <div className="overflow-x-auto w-full">
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3">Hito / Concepto</th>
                  <th className="p-3">Proyecto / Cliente</th>
                  <th className="p-3 text-right">Valor USD</th>
                  <th className="p-3 text-right">Valor COP Estimado</th>
                  <th className="p-3 text-center">Estado del Acta</th>
                  <th className="p-3 text-right">Gestión de Firma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {milestones.map((m) => {
                  const copVal = m.amountCOP || Math.round((m.amountUSD || 0) * currentTrm);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3">
                        <span className="font-bold text-gray-900 block">{m.title}</span>
                        <span className="text-[10px] text-gray-400">
                          Hito #{m.milestoneIndex || 1} • {m.percentage}% contrato
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-[#00668F] block font-mono">{m.projectCode}</span>
                        <span className="text-[11px] text-gray-600 truncate block max-w-[180px]">{m.clientName}</span>
                      </td>
                      <td className="p-3 text-right font-bold text-gray-900">USD ${m.amountUSD.toLocaleString()}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">{formatCOP(copVal)}</td>
                      <td className="p-3 text-center">
                        {m.acceptanceActSigned ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 size={11} /> Acta Firmada
                            </span>
                            {(m as any).auditEvidence?.signatureHash && (
                              <span
                                className="font-mono text-[9px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded"
                                title={(m as any).auditEvidence.signatureHash}
                              >
                                SHA-256: {(m as any).auditEvidence.signatureHash.slice(0, 10)}...
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock size={11} /> Pendiente de Firma
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!m.acceptanceActSigned ? (
                            <button
                              type="button"
                              onClick={() => onOpenActSigningModal(m)}
                              className="px-3.5 py-1.5 rounded-full bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5 active:scale-95"
                            >
                              <FileCheck2 size={13} />
                              <span>Firmar Acta</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium">
                              {m.invoiceIssued ? 'Factura Emitida' : 'Lista para Facturar'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteMilestone(m)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                            title="Eliminar Hito / Acta Permanentemente"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-900">
        <div className="flex items-center gap-2.5">
          <Clock size={18} className="text-[#F39200] shrink-0" />
          <div>
            <strong className="block font-bold">Regla de Facturación Oportuna (Procedimiento 2.4):</strong>
            <span>
              Toda factura de hito debe emitirse en un plazo máximo de <strong>48 horas</strong> tras la firma del acta
              parcial de aceptación por parte del cliente.
            </span>
          </div>
        </div>
        <div className="px-2.5 py-0.5 rounded-lg bg-white font-bold text-amber-800 border border-amber-300 self-start sm:self-auto shrink-0 text-[11px]">
          Cuenta Regresiva Activa
        </div>
      </div>

      <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900">Plan de Facturación e Hitos Contractuales</h3>
            <p className="text-xs text-gray-400">
              Control de hitos de cobro, firma de actas parciales y expedición oportuna (Regla 48h)
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewMilestone}
            className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 self-start sm:self-auto"
          >
            <Plus size={14} />
            <span>Radicar Hito Contractual</span>
          </button>
        </div>

        <LightTable
          data={milestones}
          keyExtractor={(m) => m.id}
          columns={[
            {
              key: 'milestone',
              header: 'Hito / Proyecto',
              render: (m) => (
                <div>
                  <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
                    <span>{m.title}</span>
                    <DataOriginTooltip
                      trace={{
                        sourceModule: 'Proyectos (WBS / tasks) → Productividad (documents)',
                        sourceEntityId: m.id,
                        sourceUser: m.acceptanceActSignerName || 'Interventoría & Calidad STC',
                        sourceTimestamp: m.acceptanceActSignedAt || m.dueDate,
                        targetModule: `Hito de Facturación • ${m.projectCode}`,
                        calculationLogic: m.acceptanceActSigned
                          ? 'Hito desbloqueado porque el 100% de los documentos técnicos fueron aprobados según EN 1709.'
                          : 'Requisito de Facturación: Se exige Dossier de Calidad EN 1709 completo antes de habilitar emisión.',
                        status: m.acceptanceActSigned ? 'verified' : 'pending',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateProjectCosts(m.projectId)}
                    className="text-[11px] text-[#00668F] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    title="Ver en Matriz de Costos del Proyecto"
                  >
                    <span>
                      {m.projectCode} — {m.clientName} {m.clientNit ? `(NIT: ${m.clientNit})` : ''}
                    </span>
                    <ArrowRight size={11} />
                  </button>
                </div>
              ),
            },
            {
              key: 'amountUSD',
              header: 'Valor del Hito',
              align: 'right',
              render: (m) => (
                <div className="text-right">
                  <div className="font-bold text-xs text-gray-900">{formatCOP(m.amountCOP || 0)}</div>
                  <div className="text-[10px] text-gray-400">
                    ({m.percentage}% del contrato · USD ${Number(m.amountUSD || 0).toLocaleString()})
                  </div>
                </div>
              ),
            },
            {
              key: 'countdown',
              header: 'Estado Acta / Cuenta Regresiva 48h',
              align: 'center',
              render: (m) => {
                if (!m.acceptanceActSigned) {
                  return (
                    <button
                      onClick={() => onSignMilestoneAct(m.id)}
                      className="px-3 py-1 rounded-full bg-blue-50 text-[#00668F] hover:bg-blue-100 border border-blue-200 text-[11px] font-bold transition-all shadow-2xs"
                    >
                      Firmar Acta Parcial
                    </button>
                  );
                }
                if (m.invoiceIssued) {
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 size={12} /> Facturada ({m.invoiceNumber})
                    </span>
                  );
                }
                const countdown = BusinessRulesEngine.calculateInvoiceCountdown(
                  m.acceptanceActSigned,
                  m.invoiceDeadlineTimestamp ? m.invoiceDeadlineTimestamp - 48 * 3600 * 1000 : undefined
                );
                return (
                  <div className="text-center">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold ${
                        countdown.isExpired
                          ? 'bg-rose-100 text-rose-800 animate-pulse'
                          : countdown.urgencyLevel === 'urgent'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-[#FFF7EB] text-[#8A4C00] border border-[#FEE5BF]'
                      }`}
                    >
                      <Clock size={12} />
                      {countdown.isExpired
                        ? '¡PLAZO 48h VENCIDO!'
                        : `${countdown.hoursRemaining}h ${countdown.minutesRemaining}m restantes`}
                    </span>
                    <span className="block text-[10px] text-gray-400 mt-0.5">Acta firmada por cliente</span>
                  </div>
                );
              },
            },
            {
              key: 'actions',
              header: 'Gestión / Recaudo',
              align: 'right',
              render: (m) => {
                let primaryAction: React.ReactNode = (
                  <span className="text-[11px] text-gray-400 font-medium">Pendiente de Firma</span>
                );
                if (m.acceptanceActSigned && !m.invoiceIssued) {
                  primaryAction = (
                    <button
                      type="button"
                      onClick={() => onOpenInvoiceModal(m)}
                      className="px-4 py-1.5 rounded-full bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                    >
                      Expedir Factura
                    </button>
                  );
                } else if (m.invoiceIssued && !m.isPaid) {
                  primaryAction = (
                    <button
                      type="button"
                      onClick={() => onOpenPaymentModal(m)}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <DollarSign size={13} />
                      <span>Registrar Pago</span>
                    </button>
                  );
                } else if (m.isPaid) {
                  primaryAction = (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateWithContext?.('facturacion', 'treasury_banks', {
                          bankAccountId: (m as any).bankAccountId || '',
                          reference: m.paymentReference || '',
                        });
                      }}
                      title="Ver movimiento en Bancos & Conciliación"
                      className="text-right cursor-pointer group"
                    >
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 group-hover:bg-emerald-100">
                        <CheckCircle2 size={12} /> Recaudado
                      </span>
                      {m.paymentReference && (
                        <span className="block text-[10px] text-gray-400 group-hover:text-sky-600 mt-0.5">
                          Ref: {m.paymentReference}
                        </span>
                      )}
                    </button>
                  );
                }
                return (
                  <div className="flex items-center justify-end gap-2">
                    {primaryAction}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMilestone(m);
                      }}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                      title="Eliminar Hito / Factura Permanentemente"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
      </div>
    </div>
  );
};
