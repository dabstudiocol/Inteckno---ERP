import React, { useEffect, useState } from 'react';
import { X, Sparkles, Loader2, Check } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { generateJobPositionDraftWithLuciana } from '../../../core/services/lucianaService';
import type { JobPosition } from '../../../types';

const toBulletPoints = (list?: string[] | string): string => {
  if (!list) return '';
  const items = Array.isArray(list) ? list : list.split('\n');
  return items
    .map((i) => i.replace(/^[•\-\*]\s*/, '').trim())
    .filter(Boolean)
    .map((i) => `• ${i}`)
    .join('\n');
};

const parseBulletList = (text: string): string[] => {
  if (!text) return [];
  return text
    .split('\n')
    .map((l) => l.replace(/^[•\-\*]\s*/, '').trim())
    .filter(Boolean);
};

interface CargosPositionFormModalProps {
  isOpen: boolean;
  editingPosition: JobPosition | null;
  departmentsList: string[];
  onClose: () => void;
  onSave: (position: JobPosition, isEdit: boolean) => void;
  onNotify: (type: 'success' | 'warning' | 'info' | 'urgent', title: string, msg: string) => void;
}

export const CargosPositionFormModal: React.FC<CargosPositionFormModalProps> = ({
  isOpen,
  editingPosition,
  departmentsList,
  onClose,
  onSave,
  onNotify,
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [purpose, setPurpose] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [academic, setAcademic] = useState('');
  const [experience, setExperience] = useState('');
  const [technicalSkills, setTechnicalSkills] = useState('');
  const [softSkills, setSoftSkills] = useState('');
  const [conditions, setConditions] = useState('');
  const [salaryMin, setSalaryMin] = useState(0);
  const [salaryMax, setSalaryMax] = useState(0);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingPosition) {
      setCode(editingPosition.code || '');
      setTitle(editingPosition.title || '');
      setDepartment(editingPosition.department || '');
      setPurpose(editingPosition.purpose || '');
      setResponsibilities(toBulletPoints(editingPosition.responsibilities));
      setAcademic(toBulletPoints(editingPosition.academicRequirements));
      setExperience(editingPosition.experienceRequired || '');
      setTechnicalSkills(toBulletPoints(editingPosition.technicalSkills || editingPosition.technicalSkillsRequired));
      setSoftSkills(toBulletPoints(editingPosition.softSkills));
      setConditions(toBulletPoints(editingPosition.workConditions));
      if (typeof editingPosition.salaryRange === 'object' && editingPosition.salaryRange) {
        setSalaryMin(editingPosition.salaryRange.min || 0);
        setSalaryMax(editingPosition.salaryRange.max || 0);
      } else {
        setSalaryMin(0);
        setSalaryMax(0);
      }
    } else {
      setCode('');
      setTitle('');
      setDepartment('');
      setPurpose('');
      setResponsibilities('');
      setAcademic('');
      setExperience('');
      setTechnicalSkills('');
      setSoftSkills('');
      setConditions('');
      setSalaryMin(0);
      setSalaryMax(0);
    }
  }, [isOpen, editingPosition]);

  if (!isOpen) return null;

  const handleAiAutocomplete = async () => {
    if (!title.trim()) {
      onNotify('warning', 'Título Requerido', 'Ingresa primero el título del cargo para redactar los 8 pilares.');
      return;
    }
    setIsGeneratingAi(true);
    try {
      const draft = await generateJobPositionDraftWithLuciana(title.trim(), department.trim() || 'Ingeniería y Proyectos');
      if (draft.purpose) setPurpose(draft.purpose);
      if (draft.responsibilities?.length) setResponsibilities(toBulletPoints(draft.responsibilities));
      if (draft.academicRequirements?.length) setAcademic(toBulletPoints(draft.academicRequirements));
      if (draft.experienceRequired) setExperience(draft.experienceRequired);
      if (draft.technicalSkills?.length) setTechnicalSkills(toBulletPoints(draft.technicalSkills));
      if (draft.softSkills?.length) setSoftSkills(toBulletPoints(draft.softSkills));
      if (draft.workConditions?.length) setConditions(toBulletPoints(draft.workConditions));
      if (draft.salaryMin) setSalaryMin(draft.salaryMin);
      if (draft.salaryMax) setSalaryMax(draft.salaryMax);
      onNotify('success', '8 Pilares Redactados por LUC-IA-NA', 'Revisa y ajusta el perfil antes de guardar.');
    } catch {
      onNotify('warning', 'Error IA', 'No se pudo completar el borrador automático.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onNotify('warning', 'Título Requerido', 'El título del cargo es obligatorio.');
      return;
    }
    const nowDate = new Date().toISOString().split('T')[0];
    const cleanCode =
      code.trim() ||
      `ITK-CAR-${title.trim().slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;

    const position: JobPosition = {
      ...(editingPosition || {}),
      id: editingPosition?.id || `POS-${Date.now()}`,
      code: cleanCode,
      title: title.trim(),
      department: department.trim() || 'Ingeniería y Proyectos',
      purpose: purpose.trim(),
      responsibilities: parseBulletList(responsibilities),
      academicRequirements: parseBulletList(academic),
      experienceRequired: experience.trim(),
      technicalSkills: parseBulletList(technicalSkills),
      softSkills: parseBulletList(softSkills),
      workConditions: parseBulletList(conditions),
      salaryRange: {
        min: salaryMin,
        max: salaryMax,
        currency: 'COP',
        isConfidential: true,
      },
      status: editingPosition?.status || 'activo',
      createdAt: editingPosition?.createdAt || nowDate,
      updatedAt: nowDate,
    };

    onSave(position, Boolean(editingPosition));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
        <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              {editingPosition ? `Editar Ficha: ${editingPosition.title}` : 'Nueva Ficha Oficial de Cargo (8 Pilares)'}
            </h3>
            <p className="text-[11px] text-slate-300">Estructura organizacional oficial Inteckno S.A.S.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Código</label>
              <input type="text" value={code} placeholder="ITK-CAR-..." onChange={(e) => setCode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Título del Cargo *</label>
              <div className="flex gap-2">
                <input type="text" value={title} placeholder="Ej. Ingeniero Mecánico STC" onChange={(e) => setTitle(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-300" required />
                <button type="button" onClick={handleAiAutocomplete} disabled={isGeneratingAi} className="px-3 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1 cursor-pointer">
                  {isGeneratingAi ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>IA</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Departamento</label>
              <CreatableSelect
                options={departmentsList.map((d) => ({ value: d, label: d }))}
                value={department}
                onChange={(val) => setDepartment(val)}
                placeholder="Departamento..."
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Salario Mínimo (COP)</label>
              <input type="number" min={0} value={salaryMin || ''} placeholder="0" onChange={(e) => setSalaryMin(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Salario Máximo (COP)</label>
              <input type="number" min={0} value={salaryMax || ''} placeholder="0" onChange={(e) => setSalaryMax(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Propósito del Cargo</label>
            <textarea rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Objetivo principal del cargo..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Responsabilidades Clave</label>
              <textarea rows={3} value={responsibilities} onChange={(e) => setResponsibilities(e.target.value)} placeholder="Una por línea..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Requisitos Académicos</label>
              <textarea rows={3} value={academic} onChange={(e) => setAcademic(e.target.value)} placeholder="Formación y licencias..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Experiencia Requerida</label>
            <input type="text" value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Ej. 2 años en mantenimiento electromecánico" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Competencias Técnicas</label>
              <textarea rows={2} value={technicalSkills} onChange={(e) => setTechnicalSkills(e.target.value)} placeholder="Una por línea..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Competencias Blandas</label>
              <textarea rows={2} value={softSkills} onChange={(e) => setSoftSkills(e.target.value)} placeholder="Una por línea..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Condiciones de Trabajo</label>
            <textarea rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="Sede, viajes, trabajo en alturas..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white font-bold flex items-center gap-1.5 cursor-pointer">
              <Check size={14} /> {editingPosition ? 'Actualizar Cargo' : 'Crear Cargo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
