import React, { useState, useMemo } from 'react';
import { Gauge, AlertTriangle, CheckCircle2, Plus, FileText } from 'lucide-react';
import { saveGranularRecord } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { useErp } from '../../core/storage/erpStore';
import { evaluateInstrumentBlock } from '../../utils/calibrationUtils';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import type { MetrologyCalibrationRecord } from './types';

interface Props {
  calibrations: MetrologyCalibrationRecord[];
}

export const EamMetrologyTab: React.FC<Props> = ({ calibrations }) => {
  const { documents, currentUser, notify } = useErp();

  const [name, setName] = useState('');
  const [serial, setSerial] = useState('');
  const [labName, setLabName] = useState('');
  const [traceabilityStandard, setTraceabilityStandard] = useState<'ONAC' | 'ILAC' | 'NIST'>('ONAC');
  const [validUntil, setValidUntil] = useState('');
  const [asFoundStatus, setAsFoundStatus] = useState<'en_tolerancia' | 'fuera_tolerancia'>('en_tolerancia');
  const [certificateEdmsId, setCertificateEdmsId] = useState('');

  const edmsOptions = useMemo(
    () => documents.map((d) => ({ id: d.id, value: d.id, label: `${d.title} (${d.category || 'EDMS'})` })),
    [documents]
  );

  const handleAdd = async () => {
    if (!name.trim() || !serial.trim() || !validUntil) {
      notify('warning', 'Campos requeridos', 'Ingresa instrumento, serial y fecha de vigencia.');
      return;
    }

    const rec: MetrologyCalibrationRecord = {
      id: `met-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      serial: serial.trim(),
      labName: labName.trim() || 'Laboratorio Acreditado ONAC',
      traceabilityStandard,
      validUntil,
      asFoundStatus,
      certificateEdmsId: certificateEdmsId || undefined,
    };

    await saveGranularRecord(COLECCIONES_V3.calibracionesMetrologia, rec, currentUser?.name, 'REGISTRAR_CALIBRACION');

    if (asFoundStatus === 'fuera_tolerancia') {
      await saveGranularRecord(
        'non_conformities',
        {
          id: `nc-7152-${crypto.randomUUID().slice(0, 8)}`,
          title: `Cláusula 7.1.5.2: Instrumento ${rec.serial} (${rec.name}) fuera de tolerancia`,
          severity: 'A_bloquea_entrega',
          capaAction: 'Análisis retrospectivo de OTs e informes firmados con el instrumento',
          closed: false,
          sourceInstrumentId: rec.id,
        },
        currentUser?.name,
        'NC_AUTOMATICA_7152'
      );
      notify('urgent', 'Cláusula 7.1.5.2', `Instrumento ${rec.serial} fuera de tolerancia: No Conformidad creada automáticamente.`);
    } else {
      notify('success', 'Metrología registrada', `Instrumento ${rec.serial} guardado con trazabilidad ${traceabilityStandard}.`);
    }

    setName('');
    setSerial('');
    setLabName('');
    setValidUntil('');
    setCertificateEdmsId('');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <Gauge size={16} className="text-[#00668F]" />
          Metrología y Calibración ISO 9001 (7.1.5) & ISO/IEC 17025
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Instrumento</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Torquímetro digital" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Serial</label>
            <input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Ej. TQ-2026-01" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Laboratorio</label>
            <input value={labName} onChange={(e) => setLabName(e.target.value)} placeholder="Laboratorio acreditado..." className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Trazabilidad</label>
            <select value={traceabilityStandard} onChange={(e) => setTraceabilityStandard(e.target.value as 'ONAC' | 'ILAC' | 'NIST')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="ONAC">ONAC</option>
              <option value="ILAC">ILAC</option>
              <option value="NIST">NIST</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vigente hasta</label>
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Estado As-Found</label>
            <select value={asFoundStatus} onChange={(e) => setAsFoundStatus(e.target.value as 'en_tolerancia' | 'fuera_tolerancia')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="en_tolerancia">En Tolerancia</option>
              <option value="fuera_tolerancia">Fuera de Tolerancia (7.1.5.2)</option>
            </select>
          </div>
          <CreatableSelect
            label="Certificado EDMS (opcional)"
            value={certificateEdmsId}
            onChange={setCertificateEdmsId}
            options={edmsOptions}
            placeholder="Vincular certificado..."
            allowCreate={false}
          />
          <button type="button" onClick={handleAdd} className="px-3.5 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Plus size={14} /> Registrar Calibración
          </button>
        </div>
      </div>

      {calibrations.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-200 text-xs text-slate-500">
          No hay certificados metrológicos registrados. Los registros de calibración son inmutables.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          {calibrations.map((inst) => {
            const evalRes = evaluateInstrumentBlock(inst);
            const doc = documents.find((d) => d.id === inst.certificateEdmsId);
            return (
              <div key={inst.id} className="p-3 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2">
                <div>
                  <p className="font-extrabold text-[#0B1E38]">
                    {inst.name} (S/N: {inst.serial}) — {inst.labName}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>Estándar: {inst.traceabilityStandard || 'ONAC'}</span>
                    {doc && (
                      <span className="inline-flex items-center gap-1 text-[#00668F] font-semibold">
                        <FileText size={11} /> EDMS: {doc.title}
                      </span>
                    )}
                  </p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${evalRes.blocked ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {evalRes.blocked ? (
                    <>
                      <AlertTriangle size={11} /> {evalRes.message}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={11} /> Vigente hasta {inst.validUntil}
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
