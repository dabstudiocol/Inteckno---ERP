import React from 'react';
import {
  Activity,
  BookOpen,
  Briefcase,
  DollarSign,
  GraduationCap,
  Wrench,
} from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface ProjectCategoryFieldsProps {
  selectedCategory: string;
  cableInterventionLengthMeters: number;
  setCableInterventionLengthMeters: (val: number) => void;
  componentIntervened: string;
  setComponentIntervened: (val: string) => void;
  applicableStandard: string;
  setApplicableStandard: (val: string) => void;
  measurementEquipmentName: string;
  setMeasurementEquipmentName: (val: string) => void;
  studyPhase: string;
  setStudyPhase: (val: string) => void;
  trainingTopic: string;
  setTrainingTopic: (val: string) => void;
}

export const ProjectCategoryFields: React.FC<ProjectCategoryFieldsProps> = ({
  selectedCategory,
  cableInterventionLengthMeters,
  setCableInterventionLengthMeters,
  componentIntervened,
  setComponentIntervened,
  applicableStandard,
  setApplicableStandard,
  measurementEquipmentName,
  setMeasurementEquipmentName,
  studyPhase,
  setStudyPhase,
  trainingTopic,
  setTrainingTopic,
}) => {
  return (
    <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#00668F] flex items-center gap-2">
          <Briefcase className="w-4 h-4" />
          Parámetros Técnicos Específicos del Servicio
        </h3>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Datos técnicos requeridos para la ejecución operativa de este servicio en Inteckno
        </p>
      </div>

      {/* Caso 1: MANTENIMIENTO Y MONTAJE ESPECIALIZADO / IMPLEMENTACIÓN DE PROYECTOS */}
      {(selectedCategory === 'MANTENIMIENTO Y MONTAJE ESPECIALIZADO' ||
        selectedCategory === 'IMPLEMENTACIÓN DE PROYECTOS EN SISTEMAS DE TRANSPORTE POR CABLE') && (
        <div className="space-y-3 pt-1">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#00668F]" />
            Detalles Técnicos: Mantenimiento y Montaje Electromecánico STC
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Longitud del Cable Intervenido (m) *
              </label>
              <input
                type="number"
                required
                value={cableInterventionLengthMeters || ''}
                onChange={(e) => setCableInterventionLengthMeters(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Componente Afectado / Intervenido *
              </label>
              <CreatableSelect
                options={[
                  { id: 'Balancines', name: 'Balancines (Tren de Poleas y Rodillos)' },
                  { id: 'Volantes', name: 'Volantes Motrices y de Retorno' },
                  { id: 'Reductores', name: 'Reductores y Grupos Motrices' },
                  { id: 'Mordazas', name: 'Mordazas de Cabinas' },
                  { id: 'Pilonas_Torres', name: 'Pilonas / Torres' },
                  { id: 'Cable_Tractor_Portador', name: 'Cable Tractor o Portador' },
                  { id: 'Cabinas_Vehiculos', name: 'Cabinas y Suspensión' },
                ]}
                value={componentIntervened}
                onChange={(val) => setComponentIntervened(val)}
                allowCustomText={true}
                placeholder="Seleccionar o escribir componente..."
              />
            </div>
          </div>
        </div>
      )}

      {/* Caso 2: INSPECCIONES Y MANTENIMIENTO PREDICTIVO */}
      {selectedCategory === 'INSPECCIONES Y MANTENIMIENTO PREDICTIVO' && (
        <div className="space-y-3 pt-1">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#00668F]" />
            Detalles Técnicos: Ensayos No Destructivos (END / MRT)
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Normativa Aplicable *
              </label>
              <input
                type="text"
                required
                value={applicableStandard}
                onChange={(e) => setApplicableStandard(e.target.value)}
                placeholder="Ej. UNE EN 12927 / UNE EN 1709 / ISO 4309"
                className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Equipo de Medición a Utilizar *
              </label>
              <input
                type="text"
                required
                value={measurementEquipmentName}
                onChange={(e) => setMeasurementEquipmentName(e.target.value)}
                placeholder="Ej. Cabezal MRT MH-60 / Olympus EPOCH 650"
                className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
              />
            </div>
          </div>
        </div>
      )}

      {/* Caso 3: CONSULTORIA / PROYECTOS ESPECIALES DE HERRAMIENTAS Y EQUIPOS */}
      {(selectedCategory === 'CONSULTORIA' ||
        selectedCategory === 'PROYECTOS ESPECIALES DE HERRAMIENTAS Y EQUIPOS') && (
        <div className="space-y-3 pt-1">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#00668F]" />
            Detalles Técnicos: Fase del Estudio
          </h4>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fase del Estudio *
            </label>
            <CreatableSelect
              options={[
                { id: 'Prefactibilidad', name: 'Prefactibilidad' },
                { id: 'Factibilidad', name: 'Factibilidad' },
                { id: 'Diseño', name: 'Diseño' },
                { id: 'Supervisión', name: 'Supervisión' },
                { id: 'Interventoría', name: 'Interventoría' },
                { id: 'Implementación', name: 'Implementación' },
              ]}
              value={studyPhase}
              onChange={(val) => setStudyPhase(val)}
              allowCustomText={true}
              placeholder="Seleccionar o escribir fase..."
            />
          </div>
        </div>
      )}

      {/* Caso 4: FORMACIÓN TÉCNICA ESPECIALIZADA */}
      {selectedCategory === 'FORMACIÓN TÉCNICA ESPECIALIZADA' && (
        <div className="space-y-3 pt-1">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#00668F]" />
            Detalles Técnicos: Contenido de Formación
          </h4>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tema de Capacitación *
            </label>
            <input
              type="text"
              required
              value={trainingTopic}
              onChange={(e) => setTrainingTopic(e.target.value)}
              placeholder="Ej. Procesos de mantenimiento rutinarios o especiales en componentes electromecánicos"
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface ProjectContractualFieldsProps {
  quoteCode: string;
  setQuoteCode: (val: string) => void;
  contractCode: string;
  setContractCode: (val: string) => void;
  currency: string;
  country: string;
  advancePaymentPercentage: number;
  setAdvancePaymentPercentage: (val: number) => void;
  retentionGuaranteePercentage: number;
  setRetentionGuaranteePercentage: (val: number) => void;
  paymentTermsDescription: string;
  setPaymentTermsDescription: (val: string) => void;
}

export const ProjectContractualFields: React.FC<ProjectContractualFieldsProps> = ({
  quoteCode,
  setQuoteCode,
  contractCode,
  setContractCode,
  currency,
  country,
  advancePaymentPercentage,
  setAdvancePaymentPercentage,
  retentionGuaranteePercentage,
  setRetentionGuaranteePercentage,
  paymentTermsDescription,
  setPaymentTermsDescription,
}) => (
  <div className="p-4 bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/60 rounded-xl space-y-3.5">
    <h4 className="text-xs font-bold uppercase tracking-wider text-[#00668F] flex items-center gap-1.5">
      <DollarSign className="w-4 h-4 text-[#00668F]" />
      Control Contractual, Facturación y Moneda (ADN Inteckno)
    </h4>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Código de Cotización Comercial
        </label>
        <input
          type="text"
          value={quoteCode}
          onChange={(e) => setQuoteCode(e.target.value)}
          placeholder="Ej. ITK-202411-003"
          className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-[#00668F]"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          N° Contrato / Orden de Compra Cliente
        </label>
        <input
          type="text"
          value={contractCode}
          onChange={(e) => setContractCode(e.target.value)}
          placeholder="Ej. ADM-TL-086-2022 / OC 6243"
          className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-[#00668F]"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Moneda Contractual (Autoseleccionada)
        </label>
        <input
          type="text"
          readOnly
          value={`${currency} (${country})`}
          className="w-full text-xs font-mono font-bold px-3 py-2 border rounded-lg border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-[#00668F] cursor-not-allowed"
        />
        <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block truncate">
          Toda la información financiera se proyecta en COP
        </span>
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          % Anticipo Pactado
        </label>
        <div className="relative">
          <input
            type="number"
            min="0"
            max="100"
            value={advancePaymentPercentage || ''}
            onChange={(e) => setAdvancePaymentPercentage(Number(e.target.value) || 0)}
            placeholder="0"
            className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">%</span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          % Retención de Garantía
        </label>
        <div className="relative">
          <input
            type="number"
            min="0"
            max="20"
            value={retentionGuaranteePercentage || ''}
            onChange={(e) => setRetentionGuaranteePercentage(Number(e.target.value) || 0)}
            placeholder="0"
            className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">%</span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Condición / Forma de Pago
        </label>
        <input
          type="text"
          value={paymentTermsDescription}
          onChange={(e) => setPaymentTermsDescription(e.target.value)}
          placeholder="Ej. Anticipo 30% + 70% contra entrega de informe"
          className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
        />
      </div>
    </div>
  </div>
);
