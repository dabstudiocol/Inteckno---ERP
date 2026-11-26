import React from 'react';
import { Calendar, Phone } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { Opportunity } from '../../../types';

export interface MeetingFormState {
  title: string;
  date: string;
  time: string;
  meetingMethod: 'virtual' | 'presencial';
  attendees: string;
  location: string;
  description: string;
}

interface OppActivityModalsProps {
  isScheduleMeetingModalOpen: boolean;
  selectedOppForMeeting: Opportunity | null;
  meetingForm: MeetingFormState;
  setMeetingForm: React.Dispatch<React.SetStateAction<MeetingFormState>>;
  onCloseMeeting: () => void;
  onSaveMeeting: () => void;
  isQuickCallModalOpen: boolean;
  selectedOppForCall: Opportunity | null;
  callNotes: string;
  setCallNotes: React.Dispatch<React.SetStateAction<string>>;
  onCloseCall: () => void;
  onSaveCall: () => void;
}

export const OppActivityModals: React.FC<OppActivityModalsProps> = ({
  isScheduleMeetingModalOpen,
  selectedOppForMeeting,
  meetingForm,
  setMeetingForm,
  onCloseMeeting,
  onSaveMeeting,
  isQuickCallModalOpen,
  selectedOppForCall,
  callNotes,
  setCallNotes,
  onCloseCall,
  onSaveCall,
}) => {
  return (
    <>
      {isScheduleMeetingModalOpen && selectedOppForMeeting && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200">
            <div className="bg-[#00668F] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar size={18} />
                <h3 className="text-sm font-bold">Agendar Reunión Comercial</h3>
              </div>
              <button
                type="button"
                onClick={onCloseMeeting}
                className="text-white/80 hover:text-white font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Título de la Sesión</label>
                <input
                  type="text"
                  value={meetingForm.title}
                  onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={meetingForm.date}
                    onChange={(e) => setMeetingForm({ ...meetingForm, date: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Horario</label>
                  <input
                    type="text"
                    value={meetingForm.time}
                    placeholder="10:00 AM - 11:00 AM"
                    onChange={(e) => setMeetingForm({ ...meetingForm, time: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Modalidad</label>
                  <CreatableSelect
                    value={
                      meetingForm.meetingMethod === 'virtual'
                        ? '💻 Virtual (Microsoft Teams)'
                        : '🏢 Presencial (En Sitio)'
                    }
                    onChange={(val) =>
                      setMeetingForm({
                        ...meetingForm,
                        meetingMethod: val?.includes('Virtual') ? 'virtual' : 'presencial',
                      })
                    }
                    options={[
                      '💻 Virtual (Microsoft Teams)',
                      '🏢 Presencial (En Sitio)',
                    ]}
                    placeholder="Modalidad..."
                    allowCustomText={false}
                    inputClassName="w-full text-xs p-2.5 rounded-xl border border-gray-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Ubicación / Plataforma</label>
                  <input
                    type="text"
                    value={meetingForm.location}
                    onChange={(e) => setMeetingForm({ ...meetingForm, location: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Asistentes Convocados</label>
                <input
                  type="text"
                  value={meetingForm.attendees}
                  onChange={(e) => setMeetingForm({ ...meetingForm, attendees: e.target.value })}
                  placeholder="Separados por coma..."
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Objetivo / Agenda</label>
                <textarea
                  rows={2}
                  value={meetingForm.description}
                  onChange={(e) => setMeetingForm({ ...meetingForm, description: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3 bg-gray-50 border-t border-gray-200">
              <button
                type="button"
                onClick={onCloseMeeting}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200/70 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onSaveMeeting}
                className="px-4 py-2 text-xs font-bold bg-[#00668F] text-white rounded-xl shadow-xs hover:bg-[#005273] cursor-pointer"
              >
                Integrar al Calendario Oficial
              </button>
            </div>
          </div>
        </div>
      )}

      {isQuickCallModalOpen && selectedOppForCall && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-gray-200">
            <div className="bg-emerald-600 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Phone size={18} />
                <h3 className="text-sm font-bold">Registrar Llamada con Cliente</h3>
              </div>
              <button
                type="button"
                onClick={onCloseCall}
                className="text-white/80 hover:text-white font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="text-xs text-gray-600">
                <strong className="text-gray-900 block font-semibold">{selectedOppForCall.title}</strong>
                <span>Cliente: {selectedOppForCall.clientName}</span>
                {selectedOppForCall.clientPhone && (
                  <span className="block text-emerald-700 font-bold mt-1">
                    📞 {selectedOppForCall.clientPhone}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Notas / Resumen de la Conversación
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Se conversó con el ingeniero sobre la fecha de parada técnica, enviará pliegos..."
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3 bg-gray-50 border-t border-gray-200">
              <button
                type="button"
                onClick={onCloseCall}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200/70 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onSaveCall}
                className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs cursor-pointer"
              >
                Guardar en Bitácora
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
