import React, { useEffect, useState } from 'react';
import { ShieldCheck, Scale } from 'lucide-react';
import { subscribeGranularCollection } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { subscribeComplianceDueDiligenceShared } from '../../core/storage/slices/cloudGranularSync';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import type {
  ArcoRequestRecord,
  DueDiligenceRecord,
  PrivacyConsentRecord,
  PrivacyIncidentRecord,
} from '../../types/compliance';
import { HabeasDataPanel } from './HabeasDataPanel';
import { SagrilaftPteePanel } from './SagrilaftPteePanel';

export const ComplianceModule: React.FC = () => {
  const { currentUser } = useErp();
  const [activeTab, setActiveTab] = useState<'habeas-data' | 'sagrilaft'>('habeas-data');
  const [consents, setConsents] = useState<PrivacyConsentRecord[]>([]);
  const [arcoRequests, setArcoRequests] = useState<ArcoRequestRecord[]>([]);
  const [incidents, setIncidents] = useState<PrivacyIncidentRecord[]>([]);
  const [dueDiligence, setDueDiligence] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    const unsubConsents = subscribeGranularCollection<PrivacyConsentRecord>(
      COLECCIONES_V3.autorizacionesHabeasData,
      (rows) => setConsents(rows.filter((r: any) => !r.isDeleted))
    );
    const unsubArco = subscribeGranularCollection<ArcoRequestRecord>(
      COLECCIONES_V3.solicitudesArco,
      (rows) => setArcoRequests(rows.filter((r: any) => !r.isDeleted))
    );
    const unsubInc = subscribeGranularCollection<PrivacyIncidentRecord>(
      COLECCIONES_V3.incidentesPrivacidad,
      (rows) => setIncidents(rows.filter((r: any) => !r.isDeleted))
    );
    const unsubDd = subscribeGranularCollection<DueDiligenceRecord>(
      COLECCIONES_V3.debidaDiligencia,
      (rows) => setDueDiligence(rows.filter((r: any) => !r.isDeleted))
    );
    return () => {
      unsubConsents();
      unsubArco();
      unsubInc();
      unsubDd();
    };
  }, []);

  const approvedDdCount = dueDiligence.filter((d) => d.status === 'APROBADO').length;
  const openArcoCount = arcoRequests.filter((a) => a.status !== 'respondida').length;

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl   bg-[#1E222B] p-4">
          <p className="text-[11px] font-bold uppercase text-[#94A3B8]">Autorizaciones Ley 1581</p>
          <p className="mt-1 text-2xl font-black text-[#F8FAFC]">{consents.length}</p>
        </div>
        <div className="rounded-xl   bg-[#1E222B] p-4">
          <p className="text-[11px] font-bold uppercase text-[#94A3B8]">ARCO Abiertas</p>
          <p className="mt-1 text-2xl font-black text-amber-700">{openArcoCount}</p>
        </div>
        <div className="rounded-xl   bg-[#1E222B] p-4">
          <p className="text-[11px] font-bold uppercase text-[#94A3B8]">Incidentes SIC</p>
          <p className="mt-1 text-2xl font-black text-rose-500">
            {incidents.filter((inc) => inc.estadoIncidente !== 'reportado_cerrado' && inc.status !== 'cerrado' && !inc.sicRadicado?.trim()).length}
          </p>
          <p className="mt-0.5 text-[10px] text-[#94A3B8]">
            {incidents.filter((inc) => inc.estadoIncidente !== 'reportado_cerrado' && inc.status !== 'cerrado' && !inc.sicRadicado?.trim()).length} abiertos / {incidents.length} total
          </p>
        </div>
        <div className="rounded-xl   bg-[#1E222B] p-4">
          <p className="text-[11px] font-bold uppercase text-[#94A3B8]">Terceros Aprobados</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{approvedDdCount}</p>
        </div>
      </div>

      <div className="rounded-2xl   bg-[#1E222B] p-4 shadow-sm md:p-6">
        <div className="mb-5 flex flex-wrap gap-2 pb-3">
          {hasSubPermission(currentUser?.role || '', 'cumplimiento', 'habeas-data') && (
            <button
              type="button"
              onClick={() => setActiveTab('habeas-data')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'habeas-data'
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
              }`}
            >
              <Scale className="h-4 w-4" />
              Ley 1581 / Habeas Data (ARCO & SIC)
            </button>
          )}
          {hasSubPermission(currentUser?.role || '', 'cumplimiento', 'sagrilaft') && (
            <button
              type="button"
              onClick={() => setActiveTab('sagrilaft')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === 'sagrilaft'
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              SAGRILAFT / PTEE (Debida Diligencia)
            </button>
          )}
        </div>

        {activeTab === 'habeas-data' ? (
          <HabeasDataPanel consents={consents} arcoRequests={arcoRequests} incidents={incidents} />
        ) : (
          <SagrilaftPteePanel records={dueDiligence} />
        )}
      </div>
    </div>
  );
};
