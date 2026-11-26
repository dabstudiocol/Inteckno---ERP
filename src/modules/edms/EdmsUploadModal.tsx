import React, { useState } from 'react';
import { X, UploadCloud } from 'lucide-react';
import type { DocumentItem, Project, UserRole } from '../../types';
import { CATEGORY_LABELS, TRD_SERIES_CATALOG } from './trdCatalog';

interface EdmsUploadModalProps {
  isOpen: boolean;
  projects: Project[];
  currentUserName: string;
  onClose: () => void;
  onSave: (doc: Omit<DocumentItem, 'id' | 'date'>) => void;
}

const ROLE_FILTER_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'admin_sistemas', label: 'Administrador TI' },
  { value: 'gerente_general', label: 'Gerente General' },
  { value: 'gerente_administrativa', label: 'Gerente Administrativa' },
  { value: 'gerente_proyectos', label: 'Gerente de Proyectos' },
  { value: 'hseq', label: 'Coordinador HSEQ' },
  { value: 'oficial_cumplimiento', label: 'Oficial de Cumplimiento' },
  { value: 'coord_talento_humano', label: 'Talento Humano' },
];

export const EdmsUploadModal: React.FC<EdmsUploadModalProps> = ({
  isOpen,
  projects,
  currentUserName,
  onClose,
  onSave,
}) => {
  const [docCode, setDocCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentItem['category']>('procedimientos');
  const [trdSeriesId, setTrdSeriesId] = useState('');
  const [confidentiality, setConfidentiality] = useState<
    'publico_interno' | 'restringido_area' | 'confidencial_gerencia'
  >('publico_interno');
  const [allowedRoles, setAllowedRoles] = useState<UserRole[]>([]);
  const [projectCode, setProjectCode] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const selectedTrd = TRD_SERIES_CATALOG.find((t) => t.id === trdSeriesId);

  const toggleAllowedRole = (role: UserRole) => {
    setAllowedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docCode.trim() || !title.trim()) return;
    const matchedProj = projects.find((p) => p.code === projectCode);

    onSave({
      code: docCode.trim().toUpperCase(),
      docCode: docCode.trim().toUpperCase(),
      title: title.trim(),
      category,
      categoryLabel: CATEGORY_LABELS[category],
      docScope: 'corporate_edms',
      isoStatus: 'Borrador',
      versionNumber: 1,
      version: 'v1',
      trdSeriesId: selectedTrd?.id || undefined,
      retentionYears: selectedTrd?.retentionYears,
      disposition: selectedTrd?.disposition,
      confidentiality,
      allowedRoles: confidentiality === 'restringido_area' ? allowedRoles : undefined,
      projectCode: matchedProj?.code || undefined,
      projectName: matchedProj?.name || undefined,
      uploadedBy: currentUserName,
      fileSize: 'N/A',
      fileType: fileUrl.trim() ? 'Enlace' : 'Registro',
      fileUrl: fileUrl.trim() || undefined,
      description: description.trim() || undefined,
      source: 'local_upload',
      status: 'activo',
    });

    setDocCode('');
    setTitle('');
    setTrdSeriesId('');
    setConfidentiality('publico_interno');
    setAllowedRoles([]);
    setProjectCode('');
    setFileUrl('');
    setDescription('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0B1E38] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <UploadCloud className="h-4 w-4 text-sky-300" />
            <h3 className="text-sm font-bold">Registrar Documento Oficial (EDMS / TRD)</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Código Documental ISO</label>
              <input
                type="text"
                required
                value={docCode}
                onChange={(e) => setDocCode(e.target.value)}
                placeholder="Ej. ITK-SGC-PR-001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Categoría Documental</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentItem['category'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700">Título del Documento</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nombre oficial del procedimiento, acta, plano o certificado"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Serie TRD (Ley 594)</label>
              <select
                value={trdSeriesId}
                onChange={(e) => setTrdSeriesId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                <option value="">Seleccionar serie TRD...</option>
                {TRD_SERIES_CATALOG.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} — {t.name} ({t.retentionYears} años)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">Nivel de Confidencialidad</label>
              <select
                value={confidentiality}
                onChange={(e) =>
                  setConfidentiality(
                    e.target.value as 'publico_interno' | 'restringido_area' | 'confidencial_gerencia'
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                <option value="publico_interno">Público Interno</option>
                <option value="restringido_area">Restringido por Área / Rol</option>
                <option value="confidencial_gerencia">Confidencial Gerencia / Oficialía</option>
              </select>
            </div>
          </div>

          {confidentiality === 'restringido_area' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 font-bold text-slate-700">Roles Autorizados</p>
              <div className="flex flex-wrap gap-2">
                {ROLE_FILTER_OPTIONS.map((r) => (
                  <label key={r.value} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowedRoles.includes(r.value)}
                      onChange={() => toggleAllowedRole(r.value)}
                    />
                    {r.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Proyecto Vinculado (Opcional)</label>
              <select
                value={projectCode}
                onChange={(e) => setProjectCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                <option value="">Corporativo / Transversal</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.code}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">URL / Enlace SharePoint o Storage</label>
              <input
                type="url"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700">Descripción / Alcance</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumen del contenido y aplicabilidad"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700">
              Cancelar
            </button>
            <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-2 font-bold text-white hover:bg-[#00668F]">
              Guardar Borrador v1
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
