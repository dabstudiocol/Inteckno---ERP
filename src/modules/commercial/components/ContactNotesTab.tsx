import React from 'react';
import { FileText } from 'lucide-react';
import { CRMContact } from '../../../types';

interface ContactNotesTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
}

export const ContactNotesTab: React.FC<ContactNotesTabProps> = ({
  formData,
  setFormData,
}) => {
  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
            <FileText size={16} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900">Bitácora Técnica & Notas Internas Confidenciales</h4>
            <p className="text-xs text-gray-500">
              Información interna para el equipo comercial, técnico y directivo de INTECKNO.
            </p>
          </div>
        </div>

        <textarea
          rows={8}
          placeholder="Escribe acuerdos clave, observaciones sobre el teleférico, calendarios de paradas de mantenimiento o historial de negociaciones..."
          value={formData.internalNotes || ''}
          onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })}
          className="w-full p-4 rounded-xl bg-slate-50 text-xs text-gray-800 leading-relaxed focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
        />

        <div className="flex items-center justify-between text-[11px] text-gray-400">
          <span>Visible únicamente para usuarios internos autorizados.</span>
          <span>{formData.internalNotes?.length || 0} caracteres</span>
        </div>
      </div>
    </div>
  );
};
