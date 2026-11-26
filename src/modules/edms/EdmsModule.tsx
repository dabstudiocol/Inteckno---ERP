import React, { useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Download,
  Lock,
  GitBranch,
  Archive,
  Trash2,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import type { DocumentItem } from '../../types';
import {
  CATEGORY_LABELS,
  TRD_SERIES_CATALOG,
  exportIsoMasterListCsv,
  normalizeEdmsDoc,
} from './trdCatalog';
import { EdmsUploadModal } from './EdmsUploadModal';

export const EdmsModule: React.FC = () => {
  const { documents, addDocument, updateDocument, deleteDocument, currentUser, projects, notify } = useErp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isoFilter, setIsoFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'master' | 'trd'>('master');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null);

  const canApproveIso = [
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
    'gerente_proyectos',
    'hseq',
    'oficial_cumplimiento',
  ].includes(currentUser.role);

  const corporateDocs = useMemo(() => {
    return (documents || [])
      .map(normalizeEdmsDoc)
      .filter((d) => d.docScope === 'corporate_edms')
      .filter((d) => {
        if (d.confidentiality === 'confidencial_gerencia') {
          return ['admin_sistemas', 'gerente_general', 'gerente_administrativa', 'oficial_cumplimiento'].includes(
            currentUser.role
          );
        }
        if (d.confidentiality === 'restringido_area' && Array.isArray(d.allowedRoles) && d.allowedRoles.length > 0) {
          return (
            d.allowedRoles.includes(currentUser.role) ||
            ['admin_sistemas', 'gerente_general'].includes(currentUser.role)
          );
        }
        return true;
      });
  }, [documents, currentUser.role]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return corporateDocs.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (isoFilter !== 'all' && d.isoStatus !== isoFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.docCode.toLowerCase().includes(q) ||
        (d.projectCode || '').toLowerCase().includes(q)
      );
    });
  }, [corporateDocs, search, categoryFilter, isoFilter]);

  const handleTransitionIso = (
    doc: ReturnType<typeof normalizeEdmsDoc>,
    nextStatus: 'En Revision' | 'Aprobado' | 'Obsoleto'
  ) => {
    if (!canApproveIso && (nextStatus === 'Aprobado' || nextStatus === 'Obsoleto')) {
      notify('warning', 'Permiso ISO 9001', 'Solo roles de aprobación o HSEQ pueden aprobar u obsoletar.');
      return;
    }
    updateDocument(doc.id, {
      isoStatus: nextStatus,
      status: nextStatus === 'Obsoleto' ? 'obsoleto' : 'activo',
    });
    notify('success', 'Estado ISO Actualizado', `${doc.docCode} pasó a estado ${nextStatus}.`);
  };

  const handleCreateNewVersion = (doc: ReturnType<typeof normalizeEdmsDoc>) => {
    const nextVersion = (doc.versionNumber || 1) + 1;
    updateDocument(doc.id, { isoStatus: 'Obsoleto', status: 'obsoleto' });
    addDocument({
      code: doc.docCode,
      docCode: doc.docCode,
      title: doc.title,
      category: doc.category,
      categoryLabel: doc.categoryLabel || CATEGORY_LABELS[doc.category],
      docScope: 'corporate_edms',
      isoStatus: 'Borrador',
      versionNumber: nextVersion,
      version: `v${nextVersion}`,
      trdSeriesId: doc.trdSeriesId,
      retentionYears: doc.retentionYears,
      disposition: doc.disposition,
      confidentiality: doc.confidentiality,
      allowedRoles: doc.allowedRoles,
      projectCode: doc.projectCode,
      projectName: doc.projectName,
      uploadedBy: currentUser.name,
      fileSize: doc.fileSize,
      fileType: doc.fileType,
      fileUrl: doc.fileUrl,
      description: doc.description,
      source: doc.source || 'local_upload',
      status: 'activo',
    });
    notify('success', 'Nueva Versión Creada', `${doc.docCode} v${nextVersion} creada en Borrador.`);
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1E38] text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Gestión Documental Oficial (EDMS • TRD Ley 594 • ISO 9001)
            </h2>
            <p className="text-xs text-slate-500">
              Documentos corporativos versionados e inmutables al aprobarse ({corporateDocs.length} registros).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportIsoMasterListCsv(filteredDocs)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Listado Maestro ISO 9001
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00668F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B1E38]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo Documento
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setViewMode('master')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              viewMode === 'master' ? 'bg-[#0B1E38] text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            Repositorio Maestro
          </button>
          <button
            type="button"
            onClick={() => setViewMode('trd')}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              viewMode === 'trd' ? 'bg-[#0B1E38] text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            Tabla de Retención (TRD)
          </button>
        </div>

        {viewMode === 'master' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, título o proyecto..."
                className="w-56 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="all">Todas las categorías</option>
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={isoFilter}
              onChange={(e) => setIsoFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="all">Todos los estados ISO</option>
              <option value="Borrador">Borrador</option>
              <option value="En Revision">En Revisión</option>
              <option value="Aprobado">Aprobado</option>
              <option value="Obsoleto">Obsoleto</option>
            </select>
          </div>
        )}
      </div>

      {viewMode === 'trd' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full table-fixed text-left text-xs">
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="w-24 px-3 py-2.5 font-bold">Código TRD</th>
                <th className="px-3 py-2.5 font-bold">Serie Documental</th>
                <th className="w-28 px-3 py-2.5 font-bold">Retención</th>
                <th className="w-40 px-3 py-2.5 font-bold">Disposición Final</th>
                <th className="w-24 px-3 py-2.5 font-bold">Docs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TRD_SERIES_CATALOG.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{t.code}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{t.name}</td>
                  <td className="px-3 py-2.5 text-slate-700">{t.retentionYears} años</td>
                  <td className="px-3 py-2.5 text-slate-700">{t.disposition.replace('_', ' ')}</td>
                  <td className="px-3 py-2.5 font-bold text-[#00668F]">
                    {corporateDocs.filter((d) => d.trdSeriesId === t.id).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs text-slate-500">
          No hay documentos corporativos que coincidan con el filtro actual. Use "Nuevo Documento" para registrar documentación real.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full table-fixed text-left text-xs">
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="w-32 px-3 py-2.5 font-bold">Código</th>
                <th className="px-3 py-2.5 font-bold">Título</th>
                <th className="w-20 px-3 py-2.5 font-bold">Versión</th>
                <th className="w-28 px-3 py-2.5 font-bold">Estado ISO</th>
                <th className="w-32 px-3 py-2.5 font-bold">Confidencialidad</th>
                <th className="w-52 px-3 py-2.5 font-bold">Acciones Controladas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDocs.map((doc) => {
                const isApproved = doc.isoStatus === 'Aprobado';
                return (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-800">
                      {doc.docCode}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{doc.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {doc.categoryLabel || CATEGORY_LABELS[doc.category]} {doc.projectCode ? `• ${doc.projectCode}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-700">v{doc.versionNumber}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isApproved
                            ? 'bg-emerald-100 text-emerald-800'
                            : doc.isoStatus === 'Obsoleto'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isApproved && <Lock className="h-2.5 w-2.5" />}
                        {doc.isoStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">{doc.confidentiality}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {doc.fileUrl && (
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {!isApproved && doc.isoStatus !== 'Obsoleto' && canApproveIso && (
                          <button
                            type="button"
                            onClick={() => handleTransitionIso(doc, 'Aprobado')}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Aprobar
                          </button>
                        )}
                        {isApproved && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCreateNewVersion(doc)}
                              className="inline-flex items-center gap-1 rounded bg-[#00668F] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#0B1E38]"
                            >
                              <GitBranch className="h-3 w-3" /> Nueva Versión
                            </button>
                            {canApproveIso && (
                              <button
                                type="button"
                                onClick={() => handleTransitionIso(doc, 'Obsoleto')}
                                className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-900"
                              >
                                <Archive className="h-3 w-3" /> Obsoletar
                              </button>
                            )}
                          </>
                        )}
                        {!isApproved && (
                          <button
                            type="button"
                            onClick={() => setDocToDelete(doc)}
                            className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <EdmsUploadModal
        isOpen={uploadOpen}
        projects={projects}
        currentUserName={currentUser.name}
        onClose={() => setUploadOpen(false)}
        onSave={(payload) => {
          addDocument(payload);
          notify('success', 'Documento Registrado', `${payload.docCode} creado en estado Borrador.`);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(docToDelete)}
        title="Eliminar Documento"
        itemName={docToDelete ? `${docToDelete.code} — ${docToDelete.title}` : ''}
        description="Esta acción eliminará el registro documental del repositorio EDMS."
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onConfirm={() => {
          if (!docToDelete) return;
          deleteDocument(docToDelete.id);
          notify('info', 'Documento Eliminado', `${docToDelete.title} fue eliminado.`);
          setDocToDelete(null);
        }}
        onCancel={() => setDocToDelete(null)}
      />
    </div>
  );
};
