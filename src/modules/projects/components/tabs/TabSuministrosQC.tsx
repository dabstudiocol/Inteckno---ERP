import React, { useState } from 'react';
import {
  PackageCheck, ShieldAlert, ShieldCheck, Upload, FileText, CheckCircle2,
  AlertTriangle, ExternalLink, Plus, Search, Layers, FileCheck2, Radio, Info, Trash2,
} from 'lucide-react';
import { Project } from '../../../../types';
import { CriticalSparePart, InspectionEquipment } from '../../../../types/ProjectSchema';
import { useErp } from '../../../../core/storage/erpStore';
import { enqueueOfflineAction } from '../../../../core/storage/offlineOutboxService';
import { EngineeringBomFunnel } from '../EngineeringBomFunnel';
import { EquipFormState, SpareFormState, SuministrosModals } from './SuministrosModals';
import { SuministrosSparesTable } from './SuministrosSparesTable';

interface TabSuministrosQCProps {
  project: Project;
  onUpdateProject?: (updates: Partial<Project>) => void;
}

export const TabSuministrosQC: React.FC<TabSuministrosQCProps> = ({ project, onUpdateProject }) => {
  const {
    users,
    employees,
    partners,
    products,
    requisitions,
    purchaseOrders,
    remissions,
    equipment,
    navigateWithContext,
    currentUser,
  } = useErp();

  const projectRequisitions = React.useMemo(
    () => (requisitions || []).filter((r) => !r.isDeleted && (r.projectId === project.id || (project.code && r.projectCode === project.code))),
    [requisitions, project.id, project.code]
  );

  const projectPurchaseOrders = React.useMemo(
    () => (purchaseOrders || []).filter((po) => !po.isDeleted && (po.projectId === project.id || (project.code && po.projectCode === project.code))),
    [purchaseOrders, project.id, project.code]
  );

  const projectRemissions = React.useMemo(
    () => (remissions || []).filter((rem) => !(rem as any).isDeleted && (rem.projectId === project.id || (project.code && rem.projectCode === project.code))),
    [remissions, project.id, project.code]
  );
  const staffOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => map.set(u.name, `${u.name} (${u.roleLabel || 'Personal ITK'})`));
    (employees || []).forEach((e) => {
      if (!map.has(e.fullName)) map.set(e.fullName, `${e.fullName} (${e.position})`);
    });
    return Array.from(map.entries()).map(([name, label]) => ({ value: name, label }));
  }, [users, employees]);

  const supplierOptions = React.useMemo(() => {
    return partners
      .filter((p) => p.type === 'supplier' || p.type === 'both')
      .map((p) => ({ value: p.name, label: `${p.name} (${p.taxId || 'Proveedor'})` }));
  }, [partners]);

  const productOptions = React.useMemo(() => {
    return products.map((p) => ({ value: p.name, label: `${p.sku} — ${p.name}`, code: p.sku }));
  }, [products]);

  // Subpestaña activa: Control QC vs Despiece BOM
  const [activeSubTab, setActiveSubTab] = useState<'qc_equipos' | 'bom_funnel'>('qc_equipos');
  const [isBomDiffModalOpen, setIsBomDiffModalOpen] = useState<boolean>(false);

  // Lista de Repuestos Críticos
  const [criticalSpares, setCriticalSpares] = useState<CriticalSparePart[]>(() => {
    return (project as any).criticalSpares || [];
  });

  // Lista de Equipos de Inspección (MRT, UT, etc.)
  const [inspectionEquipment, setInspectionEquipment] = useState<InspectionEquipment[]>(() => {
    return (project as any).inspectionEquipment || [];
  });

  // Modales
  const [isSpareModalOpen, setIsSpareModalOpen] = useState(false);
  const [isEquipModalOpen, setIsEquipModalOpen] = useState(false);
  const [selectedPdfPreview, setSelectedPdfPreview] = useState<{ name: string; url: string } | null>(null);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);

  const [spareToDelete, setSpareToDelete] = useState<CriticalSparePart | null>(null);
  const [equipToDelete, setEquipToDelete] = useState<InspectionEquipment | null>(null);
  const [detailSpare, setDetailSpare] = useState<CriticalSparePart | null>(null);
  const [detailEquip, setDetailEquip] = useState<InspectionEquipment | null>(null);

  // Formulario Repuesto Crítico
  const [spareForm, setSpareForm] = useState<SpareFormState>({
    partCode: '',
    name: '',
    category: 'rodamientos',
    quantityReceived: 0,
    supplier: '',
    batchNumber: '',
    verifiedBy: project.supervisorName || '',
    certificatePdf: null,
    certificateUrl: '',
    certificateNumber: '',
  });

  // Formulario Equipo de Inspección
  const [equipForm, setEquipForm] = useState<EquipFormState>({
    equipmentName: '',
    serialNumber: '',
    brand: '',
    model: '',
    calibrationDate: new Date().toISOString().split('T')[0],
    calibrationExpiryDate: '',
    laboratoryName: '',
    certificatePdf: null,
  });

  const handleFieldRemissionOfflineOrNavigate = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const remId = `REM-OFF-${Date.now()}`;
      await enqueueOfflineAction('REMISION_QR', {
        id: remId,
        remissionNumber: remId,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        status: 'en_campo',
        createdAt: new Date().toISOString(),
        notes: 'Remisión de campo registrada sin conexión (Outbox REMISION_QR)',
      });
      setMsg({
        text: `Modo Offline: Remisión ${remId} encolada en Outbox (REMISION_QR) para sincronización automática al reconectar.`,
        type: 'warning',
      });
      return;
    }
    navigateWithContext('inventario', 'create_dispatch', { projectId: project.id, projectCode: project.code });
  };

  // Helper para verificar estado de calibración
  const getCalibrationStatus = (expiryDateStr: string): { status: 'calibrado' | 'por_vencer' | 'vencido'; label: string; badgeClass: string } => {
    if (!expiryDateStr) {
      return { status: 'vencido', label: 'Sin Calibración', badgeClass: 'bg-red-50 text-red-700 border-red-200' };
    }
    const expiry = new Date(expiryDateStr).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { 
        status: 'vencido', 
        label: `CALIBRACIÓN VENCIDA (${Math.abs(diffDays)}d)`, 
        badgeClass: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-300 font-bold' 
      };
    } else if (diffDays <= 30) {
      return { 
        status: 'por_vencer', 
        label: `Por vencer (${diffDays} días)`, 
        badgeClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300' 
      };
    } else {
      return { 
        status: 'calibrado', 
        label: `Calibración Vigente (${diffDays}d)`, 
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300' 
      };
    }
  };

  // Guardar Repuesto Crítico
  const handleSaveSpare = (e: React.FormEvent) => {
    e.preventDefault();

    // REGLA DE NEGOCIO ESTRICTA: El certificado de calidad es obligatorio
    if (!spareForm.certificatePdf && !spareForm.certificateUrl) {
      setMsg({ 
        text: 'Regla de Negocio: Es OBLIGATORIO adjuntar el Certificado de Calidad en PDF para repuestos críticos (Rodamientos, Guarniciones, Mordazas).', 
        type: 'error' 
      });
      return;
    }

    const certUrl = spareForm.certificatePdf
      ? URL.createObjectURL(spareForm.certificatePdf)
      : spareForm.certificateUrl;

    const newSpare: CriticalSparePart = {
      id: `SPARE-${Date.now()}`,
      partCode: spareForm.partCode.trim(),
      name: spareForm.name.trim(),
      category: spareForm.category,
      quantityReceived: Number(spareForm.quantityReceived) || 1,
      receivedDate: new Date().toISOString().split('T')[0],
      qualityCertificateUrl: certUrl,
      qualityCertificateName: spareForm.certificatePdf?.name || spareForm.certificateNumber || 'Certificado_Calidad.pdf',
      supplier: spareForm.supplier.trim(),
      batchNumber: spareForm.batchNumber.trim(),
      verifiedBy: spareForm.verifiedBy.trim(),
      acceptanceStatus: 'aprobado',
    };

    const updated = [newSpare, ...criticalSpares];
    setCriticalSpares(updated);
    if (onUpdateProject) {
      onUpdateProject({ criticalSpares: updated } as any);
    }

    setIsSpareModalOpen(false);
    setMsg({ text: `Repuesto crítico "${newSpare.name}" recibido con Certificado de Calidad validado.`, type: 'success' });
    // Reset
    setSpareForm({
      partCode: '',
      name: '',
      category: 'rodamientos',
      quantityReceived: 1,
      supplier: '',
      batchNumber: '',
      verifiedBy: project.supervisorName || '',
      certificatePdf: null,
      certificateUrl: '',
      certificateNumber: '',
    });
  };

  // Guardar Equipo de Inspección MRT / END
  const handleSaveEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipForm.equipmentName.trim() || !equipForm.calibrationExpiryDate) {
      setMsg({ text: 'Nombre del equipo y fecha de expiración de calibración son requeridos.', type: 'error' });
      return;
    }

    const calCheck = getCalibrationStatus(equipForm.calibrationExpiryDate);
    const certUrl = equipForm.certificatePdf ? URL.createObjectURL(equipForm.certificatePdf) : undefined;

    const newEquip: InspectionEquipment = {
      id: `EQ-${Date.now()}`,
      equipmentName: equipForm.equipmentName.trim(),
      serialNumber: equipForm.serialNumber.trim() || 'SN-N/A',
      brand: equipForm.brand.trim(),
      model: equipForm.model.trim(),
      calibrationDate: equipForm.calibrationDate,
      calibrationExpiryDate: equipForm.calibrationExpiryDate,
      calibrationCertificateUrl: certUrl,
      calibrationCertificateName: equipForm.certificatePdf?.name || 'Certificado_Calibracion.pdf',
      laboratoryName: equipForm.laboratoryName.trim(),
      status: calCheck.status === 'vencido' ? 'vencido' : calCheck.status === 'por_vencer' ? 'por_vencer' : 'calibrado',
    };

    const updated = [newEquip, ...inspectionEquipment];
    setInspectionEquipment(updated);
    if (onUpdateProject) {
      onUpdateProject({ inspectionEquipment: updated } as any);
    }

    setIsEquipModalOpen(false);
    if (calCheck.status === 'vencido') {
      setMsg({ 
        text: `Atención: El equipo ${newEquip.equipmentName} fue registrado con CALIBRACIÓN VENCIDA. No debe usarse en inspecciones oficiales hasta recalibrar.`, 
        type: 'warning' 
      });
    } else {
      setMsg({ text: `Equipo de inspección "${newEquip.equipmentName}" registrado exitosamente.`, type: 'success' });
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className={`p-3 text-xs rounded-lg border flex items-center justify-between ${
          msg.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-800 dark:text-emerald-200'
            : msg.type === 'warning'
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-amber-800 dark:text-amber-200'
            : 'bg-red-50 dark:bg-red-950/30 border-red-300 text-red-800 dark:text-red-200'
        }`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-slate-600 font-bold ml-2">×</button>
        </div>
      )}

      {/* Selector de Sub-Pestaña: Control QC vs Despiece BOM */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-2xs flex items-center gap-1.5 max-w-xl">
          <button
            type="button"
            onClick={() => setActiveSubTab('qc_equipos')}
            className={`flex-1 py-2 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeSubTab === 'qc_equipos'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck size={15} />
            <span>Equipos & Calidad QC</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('bom_funnel')}
            className={`flex-1 py-2 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeSubTab === 'bom_funnel'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers size={15} />
            <span>Despiece BOM & SOLPEDs (IA)</span>
          </button>
        </div>

        {activeSubTab === 'qc_equipos' && (() => {
          const today = new Date().toISOString().split('T')[0];
          const expiredCalib = (products || []).filter(
            (p: any) => p.nextCalibrationDate && p.nextCalibrationDate < today
          );
          if (expiredCalib.length === 0) return null;
          return (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Alerta de Calibración en Inventario:</span>{' '}
                {expiredCalib.map((p: any) => `${p.name} (${p.sku}, venció ${p.nextCalibrationDate})`).join(' • ')}
              </div>
            </div>
          );
        })()}

        <button
          type="button"
          onClick={() => setIsBomDiffModalOpen(true)}
          className="px-3.5 py-2 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#00668F] dark:text-sky-400 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-2xs cursor-pointer shrink-0"
        >
          <FileCheck2 size={15} />
          <span>Comparador Revisiones BOM (Diff Plano)</span>
        </button>
      </div>

      {activeSubTab === 'bom_funnel' ? (
        <EngineeringBomFunnel project={project} />
      ) : (
        <>
      {/* SECCIÓN 0: TRAZABILIDAD EN VIVO DE ABASTECIMIENTO Y BODEGA (SOLPED -> OC -> REMISIÓN) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-semibold">Requisiciones (SOLPED)</span>
              <FileText className="w-4 h-4 text-[#00668F]" />
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {projectRequisitions.length}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {projectRequisitions.filter((r) => r.status === 'fulfilled' || r.status === 'auto_po_generated' || r.status === 'approved_for_quotation').length} aprobadas / convertidas
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('requisitions', 'filter_project', { projectId: project.id, projectCode: project.code })}
            className="mt-3 text-left text-[11px] font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Ver SOLPEDs del Proyecto</span>
            <ExternalLink size={11} />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-semibold">Órdenes de Compra (OC)</span>
              <FileCheck2 className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {projectPurchaseOrders.length}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {projectPurchaseOrders.filter((po) => po.status === 'received').length} recibidas en almacén
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('compras', 'filter_project', { projectId: project.id, projectCode: project.code })}
            className="mt-3 text-left text-[11px] font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Ir a Órdenes de Compra</span>
            <ExternalLink size={11} />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-semibold">Remisiones de Bodega en Obra</span>
              <PackageCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {projectRemissions.length}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {projectRemissions.filter((rem) => rem.status === 'en_campo').length} activas en campo
            </p>
          </div>
          <button
            type="button"
            onClick={handleFieldRemissionOfflineOrNavigate}
            className="mt-3 text-left text-[11px] font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Gestionar Despachos / Retornos</span>
            <ExternalLink size={11} />
          </button>
        </div>
      </div>

      {/* SECCIÓN 1: EQUIPOS DE INSPECCIÓN (MRT, ULTRASONIDO, CALIBRACIÓN) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#00668F]" />
            <div>
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                Equipos de Inspección Especializada (MRT, Ultrasonido, Gaussímetro)
              </h3>
              <p className="text-xs text-slate-500">
                Control estricto de vigencia de certificados de calibración según norma UNE EN 12927
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsEquipModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar Equipo de Inspección</span>
          </button>
        </div>

        {inspectionEquipment.length === 0 ? (
          <div className="p-8 text-center">
            <Radio className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              No hay equipos de inspección asignados a este proyecto
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Registra los sensores MRT, detectores de fallas o dinamómetros para validar que su certificado esté vigente antes de la corrida en cable.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Equipo / Marca / Modelo</th>
                  <th className="py-3 px-4">Número de Serie</th>
                  <th className="py-3 px-4">Laboratorio Calibrador</th>
                  <th className="py-3 px-4">Última Calibración</th>
                  <th className="py-3 px-4">Vencimiento Calibración</th>
                  <th className="py-3 px-4">Estado de Vigencia</th>
                  <th className="py-3 px-4 text-center">Certificado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {inspectionEquipment.map((eq) => {
                  const cal = getCalibrationStatus(eq.calibrationExpiryDate);
                  return (
                    <tr 
                      key={eq.id} 
                      onClick={() => setDetailEquip(eq)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 cursor-pointer group transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#00668F] transition-colors">{eq.equipmentName}</div>
                        <div className="text-[11px] text-slate-400">{eq.brand} • {eq.model}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                        {eq.serialNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {eq.laboratoryName}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {eq.calibrationDate}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        {eq.calibrationExpiryDate}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] border ${cal.badgeClass}`}>
                          {cal.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {eq.calibrationCertificateUrl ? (
                          <button
                            onClick={() => setSelectedPdfPreview({ name: eq.calibrationCertificateName || 'Calibración', url: eq.calibrationCertificateUrl! })}
                            className="inline-flex items-center gap-1 text-[#00668F] hover:underline font-medium text-xs"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Sin adjunto</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailEquip(eq)}
                            className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                            title="Ver ficha técnica"
                          >
                            <Info size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEquipToDelete(eq)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                            title="Eliminar equipo"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECCIÓN 2: REPUESTOS CRÍTICOS Y CERTIFICADOS DE CALIDAD OBLIGATORIOS */}
      <SuministrosSparesTable
        criticalSpares={criticalSpares}
        onOpenSpareModal={() => setIsSpareModalOpen(true)}
        onSelectPdfPreview={setSelectedPdfPreview}
        onSelectDetailSpare={setDetailSpare}
        onDeleteSpare={setSpareToDelete}
      />
      </>
      )}

      {/* MODAL REGISTRAR EQUIPO DE INSPECCIÓN MRT */}
      <SuministrosModals
        projectId={project.id}
        isEquipModalOpen={isEquipModalOpen}
        onCloseEquipModal={() => setIsEquipModalOpen(false)}
        equipForm={equipForm}
        setEquipForm={setEquipForm}
        onSaveEquipment={handleSaveEquipment}
        isSpareModalOpen={isSpareModalOpen}
        onCloseSpareModal={() => setIsSpareModalOpen(false)}
        spareForm={spareForm}
        setSpareForm={setSpareForm}
        onSaveSpare={handleSaveSpare}
        productOptions={productOptions}
        products={products}
        supplierOptions={supplierOptions}
        staffOptions={staffOptions}
        selectedPdfPreview={selectedPdfPreview}
        onClosePdfPreview={() => setSelectedPdfPreview(null)}
        equipToDelete={equipToDelete}
        onCancelDeleteEquip={() => setEquipToDelete(null)}
        onConfirmDeleteEquip={() => {
          if (!equipToDelete) return;
          const updated = inspectionEquipment.filter((e) => e.id !== equipToDelete.id);
          setInspectionEquipment(updated);
          onUpdateProject?.({ inspectionEquipment: updated } as any);
          setEquipToDelete(null);
        }}
        spareToDelete={spareToDelete}
        onCancelDeleteSpare={() => setSpareToDelete(null)}
        onConfirmDeleteSpare={() => {
          if (!spareToDelete) return;
          const updated = criticalSpares.filter((s) => s.id !== spareToDelete.id);
          setCriticalSpares(updated);
          onUpdateProject?.({ criticalSpares: updated } as any);
          setSpareToDelete(null);
        }}
        detailEquip={detailEquip}
        onCloseDetailEquip={() => setDetailEquip(null)}
        detailSpare={detailSpare}
        onCloseDetailSpare={() => setDetailSpare(null)}
        isBomDiffModalOpen={isBomDiffModalOpen}
        onCloseBomDiffModal={() => setIsBomDiffModalOpen(false)}
      />
    </div>
  );
};
