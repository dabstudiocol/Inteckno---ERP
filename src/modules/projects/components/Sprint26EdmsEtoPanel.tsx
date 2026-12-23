import React, { useState, useEffect } from 'react';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { FileText, Factory, Plus, Upload, AlertTriangle, CheckCircle2, Lock, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { useErp } from '../../../core/storage/erpStore';
import { EtoManufacturingOrder } from '../../../types/ProjectSchema';
import { EtoManufacturingPanel } from './EtoManufacturingPanel';

interface EngineeringDoc {
  id: string;
  code: string;
  title: string;
  version?: string;
  revision: 'Rev A' | 'AFC' | 'As-Built' | 'Obsoleto';
  attachmentUrl?: string;
  docScope?: 'corporate_edms' | 'engineering_eto' | 'rfi';
  projectId?: string;
  sentDate?: string;
  dueDate?: string;
  rfiStatus?: 'Abierto' | 'Respondido';
}

export const Sprint26EdmsEtoPanel: React.FC<{ projectId?: string }> = ({ projectId }) => {
  const { notify, projects } = useErp();
  const [tab, setTab] = useState<'edms' | 'eto'>('edms');

  const [docs, setDocs] = useState<EngineeringDoc[]>([]);
  const [rfis, setRfis] = useState<EngineeringDoc[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [dCode, setDCode] = useState('');
  const [dTitle, setDTitle] = useState('');
  const [dVersion, setDVersion] = useState('Rev. 0');
  const [dRev, setDRev] = useState<EngineeringDoc['revision']>('AFC');
  const [dFile, setDFile] = useState<File | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docToDelete, setDocToDelete] = useState<EngineeringDoc | null>(null);

  const [etos, setEtos] = useState<EtoManufacturingOrder[]>([]);

  useEffect(() => {
    if (projectId) setSelectedProjectId(projectId);
  }, [projectId]);

  useEffect(() => {
    const effectiveId = (selectedProjectId || projectId || '').trim();
    const db = getFirebaseDb();
    let u1 = () => {};
    let u2 = () => {};
    if (db) {
      u1 = onSnapshot(collection(db, COLECCIONES_V3.documentosEdms), (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as EngineeringDoc[];
        const matchesProject = (d: any) =>
          !effectiveId || d.projectId === effectiveId || d.projectCode === effectiveId;
        setDocs(items.filter((d) => d.docScope !== 'rfi' && matchesProject(d)));
        setRfis(items.filter((d) => d.docScope === 'rfi' && matchesProject(d)));
      });
      u2 = onSnapshot(collection(db, COLECCIONES_V3.ordenesTrabajo), (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }))
          .filter((d) => d.docScope === 'eto') as EtoManufacturingOrder[];
        setEtos(items);
      });
    }
    return () => { u1(); u2(); };
  }, [projectId, selectedProjectId]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          EDMS de Ingeniería, Dossier de Calidad & Manufactura ETO
        </h3>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setTab('edms')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'edms' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <FileText size={13} /> EDMS & Revisiones AFC
          </button>
          <button type="button" onClick={() => setTab('eto')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'eto' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <Factory size={13} /> Manufactura ETO & FAT
          </button>
        </div>
      </div>

      {tab === 'edms' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 items-end">
            {!projectId && (
              <div className="flex flex-col gap-0.5">
                <label className="text-[10px] font-bold text-slate-500 px-1">Proyecto</label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  <option value="">Proyecto STC...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Código Plano *</label>
              <input value={dCode} placeholder="Ej. PL-001" onChange={(e) => setDCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Título Plano</label>
              <input value={dTitle} placeholder="Título Plano / Documento" onChange={(e) => setDTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Versión</label>
              <input value={dVersion} placeholder="Ej. Rev. 0" onChange={(e) => setDVersion(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Estado</label>
              <select value={dRev} onChange={(e) => setDRev(e.target.value as EngineeringDoc['revision'])} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
                <option value="Rev A">Rev A (IFR - Para Revisión)</option>
                <option value="AFC">AFC (Aprobado Construcción)</option>
                <option value="As-Built">As-Built</option>
                <option value="Obsoleto">Obsoleto</option>
              </select>
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Adjunto PDF/CAD</label>
              <label className="px-3 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 truncate">
                <Upload size={13} className="shrink-0" />
                <span className="truncate">{dFile ? dFile.name : 'Adjuntar PDF/CAD'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf"
                  className="hidden"
                  onChange={(e) => setDFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <button type="button" disabled={isUploadingDoc} onClick={async () => {
              const effectiveProjectId = (selectedProjectId || projectId || '').trim();
              if (!dCode.trim() || !effectiveProjectId) {
                notify('urgent', 'Campos Requeridos', 'Seleccione un proyecto e ingrese el código del plano.');
                return;
              }
              setIsUploadingDoc(true);
              try {
                let attachmentUrl: string | undefined;
                if (dFile) {
                  const res = await uploadInventoryDocument(`documentos_erp/${effectiveProjectId}`, dFile);
                  attachmentUrl = res.urlArchivo;
                }
                const db = getFirebaseDb();
                if (!db) throw new Error('Firestore no disponible');
                const newId = `doc-${Date.now()}`;
                const docPayload = JSON.parse(
                  JSON.stringify({
                    id: newId,
                    code: dCode.trim(),
                    title: dTitle.trim() || dCode.trim(),
                    version: dVersion.trim() || 'Rev. 0',
                    revision: dRev,
                    status: dRev,
                    ...(attachmentUrl ? { attachmentUrl } : {}),
                    docScope: 'plano',
                    projectId: effectiveProjectId,
                    projectCode: effectiveProjectId,
                  })
                );
                await setDoc(doc(db, COLECCIONES_V3.documentosEdms, newId), docPayload);
                setDocs((prev) => [docPayload, ...prev.filter((x) => x.id !== newId)]);
                setDCode('');
                setDTitle('');
                setDFile(null);
                notify('info', 'Plano Registrado', `Plano ${dCode.trim()} (${dVersion.trim() || 'Rev. 0'}) guardado en EDMS.`);
              } catch (err: any) {
                notify('urgent', 'Error al guardar plano', err?.message || 'No se pudo subir el archivo o guardar en Firestore.');
              } finally {
                setIsUploadingDoc(false);
              }
            }} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50">
              <Plus size={14} /> {isUploadingDoc ? 'Subiendo...' : 'Registrar Plano'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[820px] table-fixed text-xs text-left">
              <thead className="bg-[#0B1E38] text-white text-[11px] uppercase">
                <tr>
                  <th className="px-3 py-2 w-28">Código</th>
                  <th className="px-3 py-2 w-24">Versión</th>
                  <th className="px-3 py-2">Título / Documento</th>
                  <th className="px-3 py-2 w-36">Estado</th>
                  <th className="px-3 py-2 w-28">Adjunto</th>
                  <th className="px-3 py-2 w-44">Control Taller (OT)</th>
                  <th className="px-3 py-2 w-14 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-4 text-center text-slate-400 italic">
                      Sin planos registrados
                    </td>
                  </tr>
                ) : (
                  docs.map((d) => {
                    const isApproved = String(d.revision) === 'AFC' || String(d.revision) === 'As-Built';
                    const isObsolete = d.revision === 'Obsoleto';
                    return (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold text-[#00668F] truncate">{d.code}</td>
                        <td className="px-3 py-2 font-mono text-slate-700">{d.version || 'Rev. 0'}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800 truncate">{d.title}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-block ${
                              isObsolete
                                ? 'bg-rose-100 text-rose-800'
                                : isApproved
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {d.revision}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {d.attachmentUrl ? (
                            <a
                              href={d.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#00668F] hover:underline font-bold"
                            >
                              Ver PDF/CAD
                            </a>
                          ) : (
                            <span className="text-slate-400">Sin adjunto</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {isApproved ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                              <CheckCircle2 size={12} /> Habilitado para OT
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 font-bold text-[11px]">
                              <Lock size={12} /> {isObsolete ? 'Obsoleto: OT Bloqueada' : 'IFR: OT Bloqueada'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setDocToDelete(d)}
                            title="Eliminar Plano"
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Registro de RFIs (Solicitudes de Información Técnica) */}
          <div className="pt-4 mt-4 border-t border-slate-200 space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Registro de RFIs (Solicitudes de Información Técnica)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
              <div className="flex flex-col gap-0.5">
                <label htmlFor="rfi-num" className="text-[10px] font-bold text-slate-500 px-1">N° RFI *</label>
                <input
                  id="rfi-num"
                  type="text"
                  placeholder="Ej. RFI-001"
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div className="md:col-span-2 flex flex-col gap-0.5">
                <label htmlFor="rfi-subj" className="text-[10px] font-bold text-slate-500 px-1">Asunto / Consulta Técnica *</label>
                <input
                  id="rfi-subj"
                  type="text"
                  placeholder="Asunto / Consulta técnica..."
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <label htmlFor="rfi-due" className="text-[10px] font-bold text-slate-500 px-1">
                  Fecha Límite Respuesta
                </label>
                <input
                  id="rfi-due"
                  type="date"
                  className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const numEl = document.getElementById('rfi-num') as HTMLInputElement | null;
                  const subjEl = document.getElementById('rfi-subj') as HTMLInputElement | null;
                  const dueEl = document.getElementById('rfi-due') as HTMLInputElement | null;
                  const rfiNum = numEl?.value?.trim() || '';
                  const subj = subjEl?.value?.trim() || '';
                  const effectiveProjectId = (selectedProjectId || projectId || '').trim();
                  if (!rfiNum || !subj || !effectiveProjectId) {
                    notify('urgent', 'Campos Requeridos', 'Ingresa el N° de RFI, el asunto y asegúrate de tener un proyecto seleccionado.');
                    return;
                  }
                  try {
                    const db = getFirebaseDb();
                    if (!db) throw new Error('Firestore no disponible');
                    const newId = `rfi-${Date.now()}`;
                    const rfiPayload = JSON.parse(
                      JSON.stringify({
                        id: newId,
                        code: rfiNum,
                        title: subj,
                        sentDate: new Date().toISOString().slice(0, 10),
                        dueDate: dueEl?.value || '',
                        status: 'abierto',
                        rfiStatus: 'Abierto',
                        docScope: 'rfi',
                        projectId: effectiveProjectId,
                        projectCode: effectiveProjectId,
                      })
                    );
                    await setDoc(doc(db, COLECCIONES_V3.documentosEdms, newId), rfiPayload);
                    setRfis((prev) => [rfiPayload, ...prev.filter((x) => x.id !== newId)]);
                    if (numEl) numEl.value = '';
                    if (subjEl) subjEl.value = '';
                    if (dueEl) dueEl.value = '';
                    notify('info', 'RFI Registrado', `Solicitud de Información ${rfiNum} guardada correctamente.`);
                  } catch (err: any) {
                    notify('urgent', 'Error al guardar RFI', err?.message || 'No se pudo guardar el RFI en Firestore.');
                  }
                }}
                className="px-3 py-1.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Registrar RFI
              </button>
            </div>
            {rfis.some((r) => r.rfiStatus !== 'Respondido' && r.dueDate && r.dueDate < new Date().toISOString().slice(0, 10)) && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0" />
                Alerta de Ingeniería: Hay RFIs vencidos sin respuesta del cliente.
              </div>
            )}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[820px] table-fixed text-xs text-left">
                <thead className="bg-[#0B1E38] text-white text-[11px] uppercase">
                  <tr>
                    <th className="px-3 py-2 w-28">N° RFI</th>
                    <th className="px-3 py-2">Asunto / Consulta Técnica</th>
                    <th className="px-3 py-2 w-28">Fecha Límite</th>
                    <th className="px-3 py-2 w-32">Días Atraso / Transc.</th>
                    <th className="px-3 py-2 w-28">Estado</th>
                    <th className="px-3 py-2 w-14 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rfis.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-4 text-center text-slate-400 italic">
                        Sin RFIs registradas
                      </td>
                    </tr>
                  ) : (
                    rfis.map((rfi) => {
                      const daysElapsed = rfi.sentDate
                        ? Math.max(0, Math.floor((Date.now() - new Date(rfi.sentDate).getTime()) / (1000 * 60 * 60 * 24)))
                        : 0;
                      const isOverdue = Boolean(
                        rfi.rfiStatus !== 'Respondido' &&
                          rfi.dueDate &&
                          rfi.dueDate < new Date().toISOString().slice(0, 10)
                      );
                      return (
                        <tr key={rfi.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono font-bold text-[#00668F] truncate">{rfi.code}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800 truncate">{rfi.title}</td>
                          <td className="px-3 py-2 text-slate-600">{rfi.dueDate || '—'}</td>
                          <td className={`px-3 py-2 font-bold ${isOverdue ? 'text-rose-700' : 'text-slate-600'}`}>
                            {daysElapsed}d {isOverdue ? '(Vencido)' : ''}
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const db = getFirebaseDb();
                                if (!db) return;
                                const nextStatus = rfi.rfiStatus === 'Respondido' ? 'Abierto' : 'Respondido';
                                const updated = { ...rfi, rfiStatus: nextStatus, status: nextStatus === 'Respondido' ? 'respondido' : 'abierto' };
                                await setDoc(doc(db, COLECCIONES_V3.documentosEdms, rfi.id), updated, { merge: true });
                              }}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                                rfi.rfiStatus === 'Respondido'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isOverdue
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {rfi.rfiStatus || 'Abierto'}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setDocToDelete(rfi)}
                              title="Eliminar RFI"
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'eto' && (
        <EtoManufacturingPanel
          projectId={projectId}
          etos={etos}
          afcDocs={docs
            .filter((d) => String(d.revision) === 'AFC' || String(d.revision) === 'As-Built')
            .map((d) => ({ id: d.id, code: d.code, title: d.title, revision: d.revision }))}
        />
      )}
      <ConfirmDeleteModal
        isOpen={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        onConfirm={async () => {
          if (!docToDelete) return;
          const db = getFirebaseDb();
          if (!db) return;
          await deleteDoc(doc(db, COLECCIONES_V3.documentosEdms, docToDelete.id));
          notify('success', 'Registro Eliminado', `${docToDelete.code} eliminado correctamente.`);
          setDocToDelete(null);
        }}
        title="Eliminar Registro EDMS / RFI"
        message={`¿Deseas eliminar permanentemente "${docToDelete?.code || ''} — ${docToDelete?.title || ''}"?`}
        requireConfirmWord={true}
      />
    </div>
  );
};
