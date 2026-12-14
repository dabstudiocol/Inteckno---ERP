import React, { useState, useEffect } from 'react';
import {
  Scissors,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  AlertTriangle,
  FileText,
  Search,
  Filter,
  DollarSign,
} from 'lucide-react';
import { InventoryWriteOffRequest } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface InventoryWriteOffsTabProps {
  onOpenNewWriteOff?: () => void;
}

export const InventoryWriteOffsTab: React.FC<InventoryWriteOffsTabProps> = ({ onOpenNewWriteOff }) => {
  const { currentUser, notify, products, inventoryWriteOffs, approveInventoryWriteOff, rejectInventoryWriteOff, recordInventoryAuditLog } = useErp();
  const writeOffs = inventoryWriteOffs || [];
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const canApproveRole = currentUser?.role === 'gerente_general' || currentUser?.role === 'admin_sistemas';

  const handleApprove = (solicitud: InventoryWriteOffRequest) => {
    if (!canApproveRole || !currentUser) {
      notify?.('urgent', 'Acceso Denegado', 'Solo Gerencia General o Administrador de Sistemas puede aprobar bajas de inventario.');
      return;
    }
    if (solicitud.solicitanteId && currentUser.id === solicitud.solicitanteId) {
      notify?.('urgent', 'Segregación de Funciones (SoD)', 'El solicitante de la baja no puede auto-aprobarla.');
      return;
    }
    const targetProd = products.find((p) => p.id === solicitud.productId || p.sku === solicitud.productSku);
    if (!targetProd || (targetProd.availableStock || 0) < solicitud.cantidad) {
      notify?.('urgent', 'Stock Insuficiente', `Existencias insuficientes para dar de baja ${solicitud.cantidad} ${solicitud.unidad}.`);
      return;
    }

    try {
      approveInventoryWriteOff(solicitud.id, currentUser.id, currentUser.name);

      // Registrar auditoría de Kardex si aplica
      const currentAvail = targetProd.availableStock || 0;
      if (recordInventoryAuditLog) {
        recordInventoryAuditLog({
          productId: targetProd.id,
          productSku: targetProd.sku,
          productName: targetProd.name,
          userId: currentUser.id,
          userName: currentUser.name,
          userEmail: currentUser.email || 'gerencia@inteckno.com.co',
          source: 'erp_web',
          previousStock: currentAvail,
          newStock: currentAvail - solicitud.cantidad,
          delta: -solicitud.cantidad,
          reason: `Baja Aprobada (${solicitud.codigoSolicitud}): ${solicitud.motivo} - Proyecto ${solicitud.centroCostosProyectoCodigo}`,
          projectCode: solicitud.centroCostosProyectoCodigo,
        });
      }

      notify?.('success', 'Baja Aprobada', `Solicitud ${solicitud.codigoSolicitud} APROBADA con éxito. Stock descontado del inventario.`);
    } catch (err) {
      console.error('Error aprobando baja:', err);
      notify?.('urgent', 'Error en Aprobación', 'Error al procesar la aprobación de la baja');
    }
  };

  const [rejectingTarget, setRejectingTarget] = useState<InventoryWriteOffRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleReject = (solicitud: InventoryWriteOffRequest) => {
    setRejectingTarget(solicitud);
    setRejectReason('');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTarget || !rejectReason.trim()) return;
    try {
      rejectInventoryWriteOff(rejectingTarget.id, rejectReason.trim());
      notify?.('info', 'Baja Rechazada', `Solicitud ${rejectingTarget.codigoSolicitud} RECHAZADA. El stock no fue modificado.`);
      setRejectingTarget(null);
      setRejectReason('');
    } catch (err) {
      console.error('Error rechazando baja:', err);
      notify?.('urgent', 'Error en Rechazo', 'Error al registrar el rechazo de la baja');
    }
  };

  const filteredWriteOffs = writeOffs.filter((item) => {
    const matchesStatus = statusFilter === 'all' || item.estado === statusFilter;
    const matchesSearch =
      item.codigoSolicitud.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.productSku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.centroCostosProyectoCodigo.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-4">
      {/* BARRA SUPERIOR DE FILTROS Y ACCIÓN */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#1E222B] p-3.5 rounded-2xl  ">
        <div className="flex items-center gap-2 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por código, artículo o proyecto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs   rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"
            />
          </div>

          <div className="w-56 shrink-0">
            <CreatableSelect
              value={
                statusFilter === 'all' ? 'Todos los Estados' :
                statusFilter === 'PENDIENTE_APROBACION_GERENCIA' ? 'Pendientes de Gerencia' :
                statusFilter === 'APROBADO_GERENCIA' ? 'Aprobados' :
                statusFilter === 'RECHAZADO_GERENCIA' ? 'Rechazados' :
                statusFilter
              }
              onChange={(val) => {
                if (val === 'Todos los Estados' || !val) setStatusFilter('all');
                else if (val === 'Pendientes de Gerencia') setStatusFilter('PENDIENTE_APROBACION_GERENCIA');
                else if (val === 'Aprobados') setStatusFilter('APROBADO_GERENCIA');
                else if (val === 'Rechazados') setStatusFilter('RECHAZADO_GERENCIA');
                else setStatusFilter(val);
              }}
              options={[
                'Todos los Estados',
                'Pendientes de Gerencia',
                'Aprobados',
                'Rechazados',
              ]}
              placeholder="Estado..."
              
              allowCustomText={false}
              inputClassName="px-3 py-2 text-xs   rounded-xl bg-[#1E222B] font-medium focus:outline-hidden"
            />
          </div>
        </div>

        {onOpenNewWriteOff && (
          <button
            onClick={onOpenNewWriteOff}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <Scissors size={14} /> Registrar Nueva Baja
          </button>
        )}
      </div>

      {/* LISTADO DE SOLICITUDES DE BAJA */}
      {filteredWriteOffs.length === 0 ? (
        <div className="bg-[#1E222B] rounded-2xl   p-8 text-center text-[#94A3B8]">
          <Scissors size={32} className="mx-auto text-slate-300 mb-2" />
          <h4 className="font-bold text-slate-200 text-sm">No hay solicitudes de baja registradas</h4>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Las bajas por retazos inutilizables de cables STC, mermas de obra o químicos END caducados aparecerán aquí con su estado de aprobación.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredWriteOffs.map((sol) => (
            <div
              key={sol.id}
              className="bg-[#1E222B] rounded-2xl   p-4 hover:shadow-xs transition-shadow flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#F8FAFC] bg-[#262B38] px-2 py-0.5 rounded text-[11px]">
                    {sol.codigoSolicitud}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                    sol.estado === 'PENDIENTE_APROBACION_GERENCIA'
                      ? 'bg-amber-100 text-amber-800  '
                      : sol.estado === 'APROBADO_GERENCIA'
                      ? 'bg-emerald-100 text-emerald-800  '
                      : 'bg-rose-100 text-rose-800  '
                  }`}>
                    {sol.estado === 'PENDIENTE_APROBACION_GERENCIA'
                      ? 'PENDIENTE APROBACIÓN GERENCIA'
                      : sol.estado === 'APROBADO_GERENCIA'
                      ? 'APROBADO POR GERENCIA'
                      : 'RECHAZADO'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#94A3B8] flex items-center gap-1">
                    <Clock size={12} /> {sol.fechaSolicitud}
                  </span>
                </div>

                <div className="font-bold text-[#F8FAFC] text-sm">
                  {sol.productName} <span className="font-mono text-xs text-[#94A3B8]">({sol.productSku})</span>
                </div>

                <div className="flex items-center gap-4 text-[#94A3B8] flex-wrap text-[11px]">
                  <span>
                    Cantidad: <strong className="text-[#F8FAFC]">{sol.cantidad} {sol.unidad}</strong>
                  </span>
                  <span>
                    Motivo: <strong className="text-rose-400">{sol.motivo}</strong>
                  </span>
                  <span className="flex items-center gap-1">
                    <Building2 size={12} className="text-[#0284C7]" />
                    Centro Costos: <strong className="text-[#0284C7] font-mono">{sol.centroCostosProyectoCodigo}</strong>
                  </span>
                  <span>
                    Impacto: <strong className="text-[#F8FAFC] font-mono">{formatCOP(sol.valorEstimadoCOP)}</strong>
                  </span>
                </div>

                <p className="text-[#94A3B8] italic bg-[#161920] p-2 rounded-lg mt-1">
                  "{sol.descripcionDetallada}"
                </p>

                {((sol as any).urlArchivo || (sol as any).soporteUrl) && (
                  <div className="pt-1">
                    <a
                      href={(sol as any).urlArchivo || (sol as any).soporteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#0284C7] text-[11px] font-bold transition-colors"
                    >
                      <FileText size={12} /> Ver Soporte
                    </a>
                  </div>
                )}

                {sol.motivoRechazo && (
                  <p className="text-rose-300 font-semibold text-[11px] bg-rose-500/10 p-1.5 rounded">
                    Motivo del Rechazo: {sol.motivoRechazo}
                  </p>
                )}
              </div>

              {/* ACCIONES DE GERENCIA */}
              {sol.estado === 'PENDIENTE_APROBACION_GERENCIA' && (
                <div className="flex items-center gap-2 shrink-0 sm:self-center">
                  <button
                    onClick={() => handleReject(sol)}
                    disabled={!canApproveRole || currentUser?.id === sol.solicitanteId}
                    className="px-3 py-1.5 rounded-xl   text-rose-700 hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <XCircle size={13} /> Rechazar
                  </button>
                  <button
                    onClick={() => handleApprove(sol)}
                    disabled={!canApproveRole || currentUser?.id === sol.solicitanteId}
                    title={
                      currentUser?.id === sol.solicitanteId
                        ? 'Bloqueo SoD: El solicitante no puede auto-aprobar la baja'
                        : !canApproveRole
                        ? 'Requiere rol Gerencia General o Administrador de Sistemas'
                        : 'Aprobar baja de inventario'
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-[#323846] disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <CheckCircle2 size={13} /> Aprobar Baja
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {rejectingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <form onSubmit={handleConfirmReject} className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Rechazar Baja {rejectingTarget.codigoSolicitud}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">Ingresa el motivo del rechazo técnico de la baja:</p>
            </div>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Motivo del rechazo técnico..."
              className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!rejectReason.trim()}
                className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar Rechazo
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
