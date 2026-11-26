import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { ClipboardCheck, AlertOctagon, Plus, ShieldCheck, Wrench, FileCheck2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { CapaAction, HseqAudit, NonConformity } from '../../../types/hseq';
import { canCloseNonConformity } from '../engines/hseqEngine';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';
import { HseqNcCapaModal } from './HseqNcCapaModal';

interface HseqQualityCapaTabProps {
  projectIdFilter?: string;
}

type ExtendedNc = NonConformity & {
  sourceType?: 'metrologia' | 'auditoria' | 'posventa' | 'campo';
  rootCauseMethod?: '5_porques' | 'ishikawa';
  evidenceRef?: string;
};

export const HseqQualityCapaTab: React.FC<HseqQualityCapaTabProps> = ({ projectIdFilter }) => {
  const { currentUser, notify } = useErp();
  const [subTab, setSubTab] = useState<'nc_capa' | 'auditorias' | 'posventa'>('nc_capa');

  const [rawNcs, setRawNcs] = useState<ExtendedNc[]>([]);
  const [capas, setCapas] = useState<CapaAction[]>([]);
  const [audits, setAudits] = useState<HseqAudit[]>([]);
  const [activeNcId, setActiveNcId] = useState<string | null>(null);

  // Form nueva NC
  const [ncTitle, setNcTitle] = useState('');
  const [ncSev, setNcSev] = useState<NonConformity['severity']>('A_bloquea_entrega');
  const [ncSource, setNcSource] = useState<'campo' | 'posventa' | 'auditoria'>('campo');
  const [ncCapaInit, setNcCapaInit] = useState('');

  // Form nueva Auditoría ISO
  const [auditCode, setAuditCode] = useState('');
  const [auditStd, setAuditStd] = useState<HseqAudit['standard']>('ISO_9001');
  const [auditDate, setAuditDate] = useState('');
  const [auditorId, setAuditorId] = useState('');
  const [auditorName, setAuditorName] = useState('');
  const [auditScope, setAuditScope] = useState('');

  useEffect(() => {
    const u1 = subscribeGranularCollection<ExtendedNc>('non_conformities', setRawNcs);
    const u2 = subscribeGranularCollection<CapaAction>('capa_actions', setCapas);
    const u3 = subscribeGranularCollection<HseqAudit>('hseq_audits', setAudits);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  // Normalización obligatoria de NC automáticas de Metrología (EamMetrologyTab.tsx)
  const normalizedNcs = useMemo<ExtendedNc[]>(() => {
    return rawNcs
      .map((nc) => ({
        ...nc,
        status: nc.status || (nc.closed ? 'cerrada' : 'abierta'),
        openedBy: nc.openedBy || 'SISTEMA_METROLOGIA',
        sourceType: nc.sourceType || (nc.sourceInstrumentId ? 'metrologia' : 'campo'),
      }))
      .filter((nc) => !projectIdFilter || !nc.projectId || nc.projectId === projectIdFilter);
  }, [rawNcs, projectIdFilter]);

  const activeNc = useMemo(
    () => normalizedNcs.find((n) => n.id === activeNcId) || null,
    [normalizedNcs, activeNcId]
  );

  const postSaleNcs = useMemo(
    () => normalizedNcs.filter((n) => n.sourceType === 'posventa'),
    [normalizedNcs]
  );

  const handleAddNc = async (overrideTitle?: string, overrideSource?: 'auditoria' | 'posventa' | 'campo') => {
    const title = (overrideTitle ?? ncTitle).trim();
    if (!title) return;
    const source = overrideSource ?? (subTab === 'posventa' ? 'posventa' : ncSource);
    const payload: ExtendedNc = {
      id: `nc-${Date.now()}`,
      ...(projectIdFilter ? { projectId: projectIdFilter } : {}),
      title,
      severity: ncSev,
      status: 'abierta',
      openedBy: currentUser?.id || 'USR-SYSTEM',
      openedAt: new Date().toISOString().slice(0, 10),
      capaAction: ncCapaInit.trim() || 'Pendiente CAPA',
      sourceType: source,
      closed: false,
    };
    await saveGranularRecord('non_conformities', payload, currentUser?.name, 'ABRIR_NC', currentUser?.id);
    if (!overrideTitle) {
      setNcTitle('');
      setNcCapaInit('');
    }
    notify('success', 'No Conformidad', `NC ${payload.id} registrada en non_conformities.`);
  };

  const handleSaveRootCause = async (
    ncId: string,
    method: '5_porques' | 'ishikawa',
    analysis: string,
    evidenceRef: string
  ) => {
    const target = normalizedNcs.find((n) => n.id === ncId);
    if (!target || !analysis.trim()) {
      notify('urgent', 'Causa Raíz', 'Debe documentar el análisis de causa raíz.');
      return;
    }
    await saveGranularRecord(
      'non_conformities',
      {
        ...target,
        rootCauseMethod: method,
        rootCauseAnalysis: analysis.trim(),
        ...(evidenceRef.trim() ? { evidenceRef: evidenceRef.trim() } : {}),
        status: target.status === 'abierta' ? 'en_analisis' : target.status,
      },
      currentUser?.name,
      'ACTUALIZAR_CAUSA_RAIZ_NC',
      currentUser?.id
    );
    notify('success', 'Causa Raíz', 'Análisis de causa raíz guardado.');
  };

  const handleAddCapa = async (
    ncId: string,
    payload: {
      actionType: 'correctiva' | 'preventiva' | 'mejora';
      description: string;
      responsibleId: string;
      responsibleName: string;
      dueDate: string;
    }
  ) => {
    const capa: CapaAction & { openedBy?: string } = {
      id: `capa-${Date.now()}`,
      nonConformityId: ncId,
      actionType: payload.actionType,
      description: payload.description,
      responsibleId: payload.responsibleId,
      responsibleName: payload.responsibleName,
      dueDate: payload.dueDate,
      status: 'en_progreso',
      openedBy: currentUser?.id || 'USR-SYSTEM',
    };
    await saveGranularRecord('capa_actions', capa, currentUser?.name, 'CREAR_CAPA', currentUser?.id);
    notify('success', 'CAPA', 'Acción CAPA asignada.');
  };

  const handleMarkCapaEffective = async (capa: CapaAction) => {
    await saveGranularRecord(
      'capa_actions',
      {
        ...capa,
        status: 'eficaz',
        verifiedEffective: true,
        verifiedBy: currentUser?.id || 'USR-SYSTEM',
        verifiedAt: new Date().toISOString().slice(0, 10),
      },
      currentUser?.name,
      'VERIFICAR_EFICACIA_CAPA',
      currentUser?.id
    );
    notify('success', 'CAPA Eficaz', 'Acción CAPA verificada como eficaz.');
  };

  const handleAttemptCloseNc = async (nc: NonConformity) => {
    const actorId = currentUser?.id || '';
    const check = canCloseNonConformity(nc, capas, actorId);
    if (!check.canClose) {
      notify('urgent', 'Bloqueo Cierre NC (SoD)', check.reasons.join(' | '));
      return;
    }
    await saveGranularRecord(
      'non_conformities',
      {
        ...nc,
        status: 'cerrada',
        closed: true,
        verifiedBy: actorId,
        closedAt: new Date().toISOString().slice(0, 10),
      },
      currentUser?.name,
      'CERRAR_NC_SOD',
      actorId
    );
    setActiveNcId(null);
    notify('success', 'NC Cerrada', `No Conformidad ${nc.id} cerrada con validación SoD.`);
  };

  const handleAddAudit = async () => {
    if (!auditCode.trim() || !auditDate || !auditorId || !auditScope.trim()) {
      notify('urgent', 'Auditoría ISO', 'Complete código, fecha, auditor líder y alcance.');
      return;
    }
    const next: HseqAudit = {
      id: `aud-${Date.now()}`,
      ...(projectIdFilter ? { projectId: projectIdFilter } : {}),
      auditCode: auditCode.trim().toUpperCase(),
      standard: auditStd,
      scheduledDate: auditDate,
      leadAuditorId: auditorId,
      leadAuditorName: auditorName,
      scope: auditScope.trim(),
      findingsCount: 0,
      compliancePercent: 100,
      status: 'programada',
    };
    await saveGranularRecord('hseq_audits', next, currentUser?.name, 'CREAR_AUDITORIA_ISO', currentUser?.id);
    setAuditCode('');
    setAuditScope('');
    setAuditorId('');
    setAuditorName('');
    notify('success', 'Auditoría ISO', 'Auditoría programada en hseq_audits.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Calidad ISO 9001 — No Conformidades, CAPA, Auditorías y Posventa
          </h3>
          <p className="text-[11px] text-slate-500">
            Ciclo cerrado Metrología (`EamMetrologyTab`) ➔ Investigación Causa Raíz ➔ CAPA ➔ Cierre SoD
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'nc_capa', label: `No Conformidades & CAPA (${normalizedNcs.length})`, icon: AlertOctagon },
            { id: 'auditorias', label: `Auditorías ISO (${audits.length})`, icon: ClipboardCheck },
            { id: 'posventa', label: `Posventa & Garantías (${postSaleNcs.length})`, icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as 'nc_capa' | 'auditorias' | 'posventa')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {(subTab === 'nc_capa' || subTab === 'posventa') && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input
              value={ncTitle}
              onChange={(e) => setNcTitle(e.target.value)}
              placeholder={subTab === 'posventa' ? 'Reclamo de garantía o servicio posventa...' : 'Descripción de No Conformidad...'}
              className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
            <select
              value={ncSev}
              onChange={(e) => setNcSev(e.target.value as NonConformity['severity'])}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="A_bloquea_entrega">Tipo A (Bloquea Entrega)</option>
              <option value="B">Tipo B (Menor)</option>
              <option value="mayor">Hallazgo Mayor ISO</option>
              <option value="observacion">Observación</option>
            </select>
            {subTab === 'nc_capa' ? (
              <select
                value={ncSource}
                onChange={(e) => setNcSource(e.target.value as 'campo' | 'posventa' | 'auditoria')}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="campo">Origen: Campo / Obra</option>
                <option value="auditoria">Origen: Auditoría ISO</option>
                <option value="posventa">Origen: Posventa / Garantía</option>
              </select>
            ) : (
              <input
                value={ncCapaInit}
                onChange={(e) => setNcCapaInit(e.target.value)}
                placeholder="Acción inmediata garantía..."
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            )}
            <button
              type="button"
              onClick={() => handleAddNc()}
              className="px-4 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Registrar NC
            </button>
          </div>

          <div className="space-y-1.5">
            {(subTab === 'posventa' ? postSaleNcs : normalizedNcs).length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No hay No Conformidades registradas en esta vista.
              </p>
            ) : (
              (subTab === 'posventa' ? postSaleNcs : normalizedNcs).map((nc) => {
                const linkedCount = capas.filter((c) => c.nonConformityId === nc.id).length;
                return (
                  <div key={nc.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-[#00668F]">{nc.id}</span>
                        <span className="font-bold text-slate-800">{nc.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase">
                          {nc.sourceType}
                        </span>
                        {nc.sourceInstrumentId && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Instrumento: {nc.sourceInstrumentId}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Abierta por: {nc.openedBy} · CAPAs vinculadas: {linkedCount} · Causa raíz: {nc.rootCauseAnalysis ? 'Documentada' : 'Pendiente'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        nc.closed || nc.status === 'cerrada'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {nc.closed || nc.status === 'cerrada' ? 'Cerrada (SoD)' : nc.status?.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveNcId(nc.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#0B1E38] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck size={12} /> Gestionar CAPA / Cierre
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {subTab === 'auditorias' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <input
              value={auditCode}
              onChange={(e) => setAuditCode(e.target.value)}
              placeholder="AUD-ISO-001"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
            <select
              value={auditStd}
              onChange={(e) => setAuditStd(e.target.value as HseqAudit['standard'])}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="ISO_9001">ISO 9001 (Calidad)</option>
              <option value="ISO_14001">ISO 14001 (Ambiental)</option>
              <option value="ISO_45001">ISO 45001 (SST)</option>
              <option value="RES_0312">Res. 0312 / 2019</option>
              <option value="RES_4272">Res. 4272 / 2021</option>
            </select>
            <input
              type="date"
              value={auditDate}
              onChange={(e) => setAuditDate(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
            <div className="md:col-span-2">
              <SmartEmployeeSelect
                label="Auditor Líder *"
                value={auditorName}
                onChange={(id, emp) => {
                  setAuditorId(emp?.employeeId || id);
                  setAuditorName(emp?.name || '');
                }}
                placeholder="Seleccionar auditor..."
              />
            </div>
            <button
              type="button"
              onClick={handleAddAudit}
              className="px-3 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]"
            >
              <Plus size={14} /> Programar
            </button>
            <input
              value={auditScope}
              onChange={(e) => setAuditScope(e.target.value)}
              placeholder="Alcance de auditoría (ej. Proceso END, Bodega y Trabajos en Pilona)"
              className="md:col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>

          <div className="space-y-1.5">
            {audits.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Sin auditorías ISO registradas en `hseq_audits`.</p>
            ) : (
              audits.map((a) => (
                <div key={a.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#00668F] mr-2">{a.auditCode}</span>
                    <span className="font-bold text-slate-800">{a.standard}</span>
                    <span className="text-slate-600 ml-2">— {a.scope}</span>
                    <span className="text-slate-400 ml-2">({a.scheduledDate} · Auditor: {a.leadAuditorName || a.leadAuditorId})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddNc(`Hallazgo en Auditoría ${a.auditCode}: ${a.scope}`, 'auditoria')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileCheck2 size={12} /> Generar NC desde Hallazgo
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <HseqNcCapaModal
        nc={activeNc}
        capas={capas}
        onClose={() => setActiveNcId(null)}
        onSaveRootCause={handleSaveRootCause}
        onAddCapa={handleAddCapa}
        onMarkCapaEffective={handleMarkCapaEffective}
        onAttemptCloseNc={handleAttemptCloseNc}
      />
    </div>
  );
};
