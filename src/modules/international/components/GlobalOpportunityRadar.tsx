import React, { useState, useMemo, useEffect } from 'react';
import { collection, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { getFirebaseDb, reportSnapshotSyncMeta, clearSnapshotSyncMeta } from '../../../core/services/firebaseClient';
import { stripUndefinedDeep } from '../../../core/services/firestoreClient';
import { Radar, Sparkles, RefreshCw, Settings } from 'lucide-react';
import { GlobalOpportunity } from '../types';
import { getStoredOpportunities, scanOpportunitiesWithAi } from '../services/opportunityScannerService';
import { useErp } from '../../../core/storage/erpStore';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { UniversalModuleConfigModal } from '../../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { fetchLiveExchangeRates, formatBudgetCOP, getCachedRates, LiveForexResult } from '../services/exchangeRateService';
import { RadarFiltersBar } from './RadarFiltersBar';
import { RadarOpportunityCard } from './RadarOpportunityCard';
import { RadarVerifyModal } from './RadarVerifyModal';

interface GlobalOpportunityRadarProps {
  onSelectForQuotation?: (opportunity: GlobalOpportunity) => void;
}

export const GlobalOpportunityRadar: React.FC<GlobalOpportunityRadarProps> = ({
  onSelectForQuotation,
}) => {
  const { createOpportunity, opportunities: crmOpportunities, currentUser, notify, navigateWithContext } = useErp();

  const configuredCountries = useModuleCatalog('radar-oportunidades', 'monitoredCountries');
  const configuredCategories = useModuleCatalog('radar-oportunidades', 'opportunityCategories');

  const [opportunities, setOpportunities] = useState<GlobalOpportunity[]>(getStoredOpportunities());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('Todos');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');

  const [priceRange, setPriceRange] = useState<string>('todos');
  const [deadlineFilter, setDeadlineFilter] = useState<string>('todos');
  const [matchFilter, setMatchFilter] = useState<string>('todos');
  const [sortBy, setSortBy] = useState<string>('match');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [forexData, setForexData] = useState<LiveForexResult | null>(null);
  const [isRefreshingTrm, setIsRefreshingTrm] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [aiScanSummary, setAiScanSummary] = useState<string | null>(null);
  const [convertedIds, setConvertedIds] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [verifyingOpportunity, setVerifyingOpportunity] = useState<GlobalOpportunity | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [radarOppToDelete, setRadarOppToDelete] = useState<GlobalOpportunity | null>(null);
  const [deletedRadarIds, setDeletedRadarIds] = useState<string[]>([]);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    try {
      const legacy = localStorage.getItem('ITK_DELETED_RADAR_OPPS');
      if (legacy) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDeletedRadarIds(parsed);
          const now = new Date().toISOString();
          parsed.slice(0, 50).forEach((oppId: string) => {
            if (typeof oppId === 'string' && oppId.trim()) {
              setDoc(
                doc(db, 'radar_opportunities', oppId),
                stripUndefinedDeep({ id: oppId, title: oppId, dismissed: true, status: 'dismissed', updatedAt: now }),
                { merge: true }
              ).catch(() => {});
            }
          });
        }
        localStorage.removeItem('ITK_DELETED_RADAR_OPPS');
      }
    } catch (err) {
      console.warn('[Radar] Error leyendo localStorage:', err);
    }

    const radarQuery = query(collection(db, 'radar_opportunities'), limit(200));
    const unsubRadar = onSnapshot(
      radarQuery,
      { includeMetadataChanges: true },
      (snap) => {
        reportSnapshotSyncMeta('radar_opportunities', {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });
        const dismissedIds: string[] = [];
        const activeDocs: GlobalOpportunity[] = [];
        snap.docs.forEach((d) => {
          const data = { id: d.id, ...(d.data() as Record<string, unknown>) } as GlobalOpportunity & {
            dismissed?: boolean;
          };
          if (data.dismissed || data.status === ('dismissed' as any)) {
            dismissedIds.push(d.id);
          } else if (data.title) {
            activeDocs.push(data);
          }
        });
        setDeletedRadarIds(dismissedIds);
        if (activeDocs.length > 0) {
          setOpportunities((prev) => {
            const byId = new Map<string, GlobalOpportunity>();
            prev.forEach((p) => byId.set(p.id, p));
            activeDocs.forEach((a) => byId.set(a.id, a));
            return Array.from(byId.values()).filter((item) => !dismissedIds.includes(item.id));
          });
        }
      },
      (err) => console.warn('[Radar] Snapshot radar_opportunities:', err?.code || err)
    );

    const leadsQuery = query(collection(db, 'leads'), limit(200));
    const unsubLeads = onSnapshot(
      leadsQuery,
      { includeMetadataChanges: true },
      (snap) => {
        reportSnapshotSyncMeta('radar_leads', {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });
        const nextMap: Record<string, boolean> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as { radarOppId?: string };
          if (data?.radarOppId) nextMap[data.radarOppId] = true;
        });
        setConvertedIds(nextMap);
      },
      (err) => console.warn('[Radar] Snapshot leads:', err?.code || err)
    );

    return () => {
      unsubRadar();
      unsubLeads();
      clearSnapshotSyncMeta('radar_opportunities');
      clearSnapshotSyncMeta('radar_leads');
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetchLiveExchangeRates().then((data) => {
      if (isMounted) setForexData(data);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefreshTrm = async () => {
    setIsRefreshingTrm(true);
    try {
      const data = await fetchLiveExchangeRates();
      setForexData(data);
    } finally {
      setIsRefreshingTrm(false);
    }
  };

  const currentRates = forexData?.rates || getCachedRates();

  const handleCopyCode = (code: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2200);
  };

  const availableCountries = useMemo(() => {
    const fromConfig = configuredCountries.map((c) => c.name);
    const fromData = opportunities.map((o) => o.country);
    return ['Todos', ...Array.from(new Set([...fromConfig, ...fromData]))];
  }, [configuredCountries, opportunities]);

  const availableCategories = useMemo(() => {
    return ['Todas', ...configuredCategories.map((c) => c.name)];
  }, [configuredCategories]);

  const handleScanWithAi = async () => {
    setIsScanning(true);
    notify?.(
      'info',
      'Rastreando Oportunidades & Licitaciones',
      'Consultando en tiempo real SECOP II y bases de datos oficiales de contratación...'
    );
    try {
      const activeCountriesNames = configuredCountries.map((c) => c.name);
      const res = await scanOpportunitiesWithAi(
        searchQuery,
        selectedCountry,
        selectedCategory,
        priceRange,
        activeCountriesNames
      );
      setOpportunities(res.opportunities);
      setAiScanSummary(res.summary);
      notify?.(
        'success',
        res.newCount > 0 ? 'Nuevas Oportunidades Sincronizadas' : 'Radar Actualizado al Minuto',
        res.newCount > 0
          ? `Se incorporaron ${res.newCount} nuevos procesos oficiales de contratación al Radar.`
          : `Se verificaron las fuentes oficiales. ${res.opportunities.length} licitaciones vigentes al día.`
      );
    } catch (e) {
      console.error('Error al escanear con IA:', e);
      notify?.('warning', 'Error de Conexión', 'No se pudo conectar con el portal de datos. Mostrando catálogo verificado.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConvertToCrm = async (opp: GlobalOpportunity) => {
    const alreadyInCrm =
      convertedIds[opp.id] ||
      opp.isConvertedToCrm ||
      crmOpportunities.some(
        (o) => o.title.toLowerCase() === opp.title.toLowerCase() && o.clientName.toLowerCase() === opp.entity.toLowerCase()
      );
    if (alreadyInCrm) {
      navigateWithContext('crm', 'view_opportunity', { query: opp.entity || opp.title });
      return;
    }

    createOpportunity({
      title: opp.title,
      clientId: `CLI-${opp.id}`,
      clientName: opp.entity,
      clientContactPerson: opp.contactName || 'Comité de Adquisiciones STC',
      clientEmail: opp.contactEmail || '',
      cableType: 'Teleférico / Sistema por Cable STC',
      country: opp.country,
      estimatedValueUSD: opp.budgetUSD,
      probabilityPct: opp.matchScore,
      stage: 'prospecting',
      expectedCloseDate: opp.deadline || new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      technicalSpecs: `[RADAR IA - ${opp.sourcePlatform}] Pliego: ${opp.procurementCode || 'N/A'}. Requerimientos: ${opp.productsRequired.join(', ')}. Fuente oficial: ${opp.directSourceUrl || opp.sourceUrl}`,
      assignedOwnerId: currentUser.id,
      assignedOwnerName: currentUser.name,
      tags: ['Radar IA', opp.country, opp.category, opp.sourcePlatform],
    });

    const db = getFirebaseDb();
    if (db) {
      const leadId = `LEAD-${opp.id}`;
      await setDoc(
        doc(db, 'leads', leadId),
        {
          id: leadId,
          radarOppId: opp.id,
          title: opp.title,
          entity: opp.entity,
          country: opp.country,
          budgetUSD: opp.budgetUSD,
          convertedByUserId: currentUser.id,
          convertedByUserName: currentUser.name,
          convertedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch((err) => console.warn('[Radar] Error persistiendo lead en Firestore:', err));
    }

    setConvertedIds((prev) => ({ ...prev, [opp.id]: true }));
    notify?.('success', 'Licitación Transferida al CRM', `La oportunidad "${opp.title}" ha sido incorporada al Pipeline Comercial.`);
    navigateWithContext('crm', 'view_opportunity', { query: opp.entity || opp.title });
  };

  const filteredOpportunities = useMemo(() => {
    const result = opportunities.filter((opp) => {
      const matchesSearch =
        searchQuery === '' ||
        opp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        opp.entity.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (opp.procurementCode && opp.procurementCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
        opp.productsRequired.some((p) => p.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCountry = selectedCountry === 'Todos' || opp.country.toLowerCase() === selectedCountry.toLowerCase();

      let matchesCategory = selectedCategory === 'Todas';
      if (!matchesCategory) {
        const sel = selectedCategory.toLowerCase();
        const cat = (opp.category || '').toLowerCase();
        const lbl = (opp.categoryLabel || '').toLowerCase();
        matchesCategory =
          opp.category === selectedCategory ||
          lbl.includes(sel) ||
          sel.includes(cat) ||
          (sel.includes('repuesto') && (cat.includes('repuesto') || lbl.includes('repuesto'))) ||
          (sel.includes('mantenimiento') && (cat.includes('mantenimiento') || lbl.includes('mantenimiento'))) ||
          (sel.includes('inspecci') && (cat.includes('inspecci') || lbl.includes('inspecci'))) ||
          (sel.includes('moderniz') && (cat.includes('moderniz') || lbl.includes('moderniz')));
      }

      let matchesPrice = true;
      if (priceRange === 'lt100k') matchesPrice = opp.budgetUSD < 100000;
      else if (priceRange === '100k-250k') matchesPrice = opp.budgetUSD >= 100000 && opp.budgetUSD <= 250000;
      else if (priceRange === '250k-500k') matchesPrice = opp.budgetUSD > 250000 && opp.budgetUSD <= 500000;
      else if (priceRange === 'gt500k') matchesPrice = opp.budgetUSD > 500000;

      let matchesMatch = true;
      if (matchFilter === 'gt90') matchesMatch = opp.matchScore >= 90;
      else if (matchFilter === 'gt80') matchesMatch = opp.matchScore >= 80;

      let matchesDeadline = true;
      if (deadlineFilter !== 'todos' && opp.deadline) {
        const diffDays = Math.ceil((new Date(opp.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (deadlineFilter === 'urgent15') matchesDeadline = diffDays > 0 && diffDays <= 15;
        else if (deadlineFilter === 'next30') matchesDeadline = diffDays > 0 && diffDays <= 30;
        else if (deadlineFilter === 'gt30') matchesDeadline = diffDays > 30;
      }

      return matchesSearch && matchesCountry && matchesCategory && matchesPrice && matchesMatch && matchesDeadline;
    });

    result.sort((a, b) => {
      if (sortBy === 'match') return b.matchScore - a.matchScore;
      if (sortBy === 'budget_desc') return b.budgetUSD - a.budgetUSD;
      if (sortBy === 'budget_asc') return a.budgetUSD - b.budgetUSD;
      if (sortBy === 'deadline_asc') return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      if (sortBy === 'published_desc') return new Date(b.publishedDate).getTime() - new Date(a.publishedDate).getTime();
      return 0;
    });

    return result;
  }, [opportunities, searchQuery, selectedCountry, selectedCategory, priceRange, matchFilter, deadlineFilter, sortBy]);

  const totalMarketVolumeUSD = useMemo(
    () => filteredOpportunities.reduce((acc, curr) => acc + (curr.budgetUSD || 0), 0),
    [filteredOpportunities]
  );
  const highMatchCount = useMemo(
    () => filteredOpportunities.filter((o) => o.matchScore >= 90).length,
    [filteredOpportunities]
  );
  const uniqueCountriesCount = useMemo(
    () => new Set(filteredOpportunities.map((o) => o.country)).size,
    [filteredOpportunities]
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full aspect-square bg-[#00668F] text-white flex items-center justify-center shrink-0">
            <Radar size={20} />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
              <span>Radar de Licitaciones & Oportunidades</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                Fuentes Oficiales
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
              Monitoreo automático de licitaciones públicas (SECOP II, CompraNet, SERCOP, Mercado Público) y compras privadas en sistemas de transporte por cable.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-4 bg-slate-50/80 p-2.5 sm:p-3 rounded-xl w-full lg:w-auto">
          <div className="text-center px-1 sm:px-2">
            <span className="text-[9.5px] sm:text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">
              Volumen Radar
            </span>
            <span className="text-xs sm:text-sm font-black text-slate-900 block truncate">
              {formatBudgetCOP(totalMarketVolumeUSD, currentRates)}
            </span>
            <span className="text-[9.5px] sm:text-[10px] text-[#00668F] font-semibold block truncate">
              ≈ ${totalMarketVolumeUSD.toLocaleString()} USD
            </span>
          </div>
          <div className="text-center px-1 sm:px-2 border-l border-slate-200/70">
            <span className="text-[9.5px] sm:text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">
              Afinidad ≥90%
            </span>
            <span className="text-xs sm:text-sm font-black text-emerald-600">{highMatchCount} Licit.</span>
          </div>
          <div className="text-center px-1 sm:px-2 border-l border-slate-200/70">
            <span className="text-[9.5px] sm:text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">
              Cobertura
            </span>
            <span className="text-xs sm:text-sm font-black text-[#00668F]">{uniqueCountriesCount} Países</span>
          </div>
          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="hidden sm:flex p-2 bg-white hover:bg-slate-100 text-slate-500 rounded-lg border border-slate-200 transition-colors cursor-pointer shrink-0"
            title="Configurar Países, Portales y Categorías"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-50 rounded-xl text-[11px] text-slate-600">
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <span className="font-bold text-[#00668F] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>TRM del Día (COP / USD):</span>
          </span>
          <span className="font-black text-slate-900">1 USD = ${currentRates.COP.toLocaleString('es-CO')} COP</span>
          <span className="hidden md:inline text-slate-400">•</span>
          <span className="hidden md:inline text-slate-500">
            1 EUR = ${(Math.round((currentRates.COP / currentRates.EUR) * 10) / 10).toLocaleString('es-CO')} COP
          </span>
          <span className="hidden lg:inline text-slate-400">•</span>
          <span className="hidden lg:inline text-slate-500">
            {forexData?.isLive ? `En vivo (${forexData.lastUpdateUtc.slice(0, 16)})` : 'Tasas de referencia oficial'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleRefreshTrm}
          disabled={isRefreshingTrm}
          className="text-[11px] font-bold text-[#00668F] hover:bg-sky-50 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={11} className={isRefreshingTrm ? 'animate-spin' : ''} />
          <span>{isRefreshingTrm ? 'Actualizando...' : 'Actualizar TRM'}</span>
        </button>
      </div>

      <RadarFiltersBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCountry={selectedCountry}
        setSelectedCountry={setSelectedCountry}
        availableCountries={availableCountries}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        availableCategories={availableCategories}
        showAdvancedFilters={showAdvancedFilters}
        setShowAdvancedFilters={setShowAdvancedFilters}
        priceRange={priceRange}
        setPriceRange={setPriceRange}
        deadlineFilter={deadlineFilter}
        setDeadlineFilter={setDeadlineFilter}
        matchFilter={matchFilter}
        setMatchFilter={setMatchFilter}
        sortBy={sortBy}
        setSortBy={setSortBy}
        isScanning={isScanning}
        onScanWithAi={handleScanWithAi}
      />

      {aiScanSummary && (
        <div className="bg-sky-50/70 p-3.5 rounded-xl border border-sky-100 flex items-start gap-3 text-xs text-sky-950">
          <Sparkles size={16} className="text-[#00668F] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-[#00668F] block">Informe del Escáner de Mercado IA:</span>
            <p className="text-slate-600 leading-relaxed">{aiScanSummary}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredOpportunities
          .filter((o) => !deletedRadarIds.includes(o.id))
          .map((opp) => (
            <RadarOpportunityCard
              key={opp.id}
              opp={opp}
              isConverted={Boolean(convertedIds[opp.id] || opp.isConvertedToCrm)}
              copiedCode={copiedCode}
              currentRates={currentRates}
              onCopyCode={handleCopyCode}
              onVerify={setVerifyingOpportunity}
              onConvertToCrm={handleConvertToCrm}
              onViewInCrm={(o) => navigateWithContext('crm', 'view_opportunity', { query: o.entity || o.title })}
              onSelectForQuotation={onSelectForQuotation}
              onRequestDelete={setRadarOppToDelete}
            />
          ))}
      </div>

      {filteredOpportunities.length === 0 && (
        <div className="bg-white p-6 sm:p-10 rounded-xl text-center space-y-3">
          <Radar size={36} className="mx-auto text-slate-300" />
          <h4 className="text-sm font-bold text-slate-800">No se encontraron oportunidades con los filtros seleccionados</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Prueba ajustando el rango de presupuesto, país o plazos, o haz clic en <strong>Rastrear Nuevas Oportunidades IA</strong> para explorar la web con estos criterios.
          </p>
        </div>
      )}

      <RadarVerifyModal
        opportunity={verifyingOpportunity}
        copiedCode={copiedCode}
        currentRates={currentRates}
        onClose={() => setVerifyingOpportunity(null)}
        onCopyCode={handleCopyCode}
        onConvertToCrm={handleConvertToCrm}
        onSelectForQuotation={onSelectForQuotation}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="radar-oportunidades"
      />

      <ConfirmDeleteModal
        isOpen={Boolean(radarOppToDelete)}
        title="Eliminar Oportunidad del Radar"
        itemName={radarOppToDelete ? `${radarOppToDelete.title} (${radarOppToDelete.country})` : ''}
        description="Esta acción retirará permanentemente esta licitación del Radar de Oportunidades."
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onConfirm={() => {
          if (radarOppToDelete) {
            const nextDel = Array.from(new Set([...deletedRadarIds, radarOppToDelete.id]));
            setDeletedRadarIds(nextDel);
            const db = getFirebaseDb();
            if (db) {
              setDoc(
                doc(db, 'radar_opportunities', radarOppToDelete.id),
                stripUndefinedDeep({
                  id: radarOppToDelete.id,
                  title: radarOppToDelete.title,
                  country: radarOppToDelete.country,
                  dismissed: true,
                  status: 'dismissed',
                  updatedAt: new Date().toISOString(),
                }),
                { merge: true }
              ).catch((err) => console.warn('[Radar] Error marcando oportunidad como dismissed:', err));
            }
            setOpportunities((prev) => prev.filter((o) => o.id !== radarOppToDelete.id));
            notify('info', 'Oportunidad Retirada', `Se eliminó "${radarOppToDelete.title}" del Radar.`);
            setRadarOppToDelete(null);
          }
        }}
        onCancel={() => setRadarOppToDelete(null)}
      />
    </div>
  );
};
