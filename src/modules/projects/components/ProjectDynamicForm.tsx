import React, { useState, useMemo, useEffect } from 'react';
import { formatCOP } from '../../../core/services/trmService';
import { Building2, Compass, Check, Radio, Settings } from 'lucide-react';
import { Project, Opportunity, User, Partner } from '../../../types';
import { INTECKNO_PORTFOLIO } from '../../../core/config/portfolioCatalog';
import { INTECKNO_CLIENTES_REALES } from '../../../core/config/intecknoDomainCatalog';
import { OFFICIAL_COUNTRIES } from '../../../core/services/taxService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ProjectCategoryFields, ProjectContractualFields } from './ProjectCategoryFields';

interface ProjectDynamicFormProps {
  opportunities: Opportunity[];
  erpUsers: User[];
  partners?: Partner[];
  currentTrm: number;
  initialData?: Partial<Project>;
  onSubmit: (projectData: Partial<Project> & {
    categoryId: string;
    serviceId: string;
    dynamicData: Record<string, any>;
  }) => void;
  onCancel: () => void;
}

export const ProjectDynamicForm: React.FC<ProjectDynamicFormProps> = ({
  opportunities,
  erpUsers,
  partners = [],
  currentTrm,
  initialData,
  onSubmit,
  onCancel,
}) => {
  const isEditing = Boolean(initialData);
  const [selectedOppId, setSelectedOppId] = useState<string>('');

  // 1. Código de Proyecto y Centro de Costos (1 Proyecto = 1 Centro de Costos)
  const defaultCode = initialData?.code || '';
  const [code, setCode] = useState(defaultCode);
  const [, setCostCenter] = useState(initialData?.costCenter || defaultCode);

  const handleCodeChange = (newCode: string) => {
    if (isEditing) return; // Inmutable en edición: 1 Proyecto = 1 Centro de Costos
    setCode(newCode);
    setCostCenter(newCode);
  };

  const [name, setName] = useState(initialData?.name || '');

  // 2. Clientes conectados con catálogo real de Inteckno + Terceros/CRM
  const knownClients = useMemo(() => {
    const map = new Map<string, { name: string; taxId?: string; city?: string }>();
    INTECKNO_CLIENTES_REALES.forEach(c => {
      const city = `${c.city}, ${c.country}`;
      map.set(c.name.trim().toLowerCase(), { name: c.name.trim(), city });
      map.set(c.shortName.trim().toLowerCase(), { name: c.shortName.trim(), city });
    });
    partners.forEach(p => {
      if (p.name && (p.type === 'customer' || p.type === 'both' || !p.type)) {
        map.set(p.name.trim().toLowerCase(), { name: p.name.trim(), taxId: p.taxId, city: p.city });
      }
    });
    opportunities.forEach(opp => {
      if (opp.clientName && !map.has(opp.clientName.trim().toLowerCase())) {
        map.set(opp.clientName.trim().toLowerCase(), { name: opp.clientName.trim() });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [partners, opportunities]);

  const [clientName, setClientName] = useState(initialData?.clientName || '');
  const [clientNit, setClientNit] = useState(() => {
    const existing = (initialData as any)?.clientNit || '';
    if (existing) return existing;
    const name = (initialData?.clientName || '').trim().toLowerCase();
    if (!name) return '';
    const matched = knownClients.find((c) => c.name.toLowerCase() === name);
    return matched?.taxId || '';
  });
  const [location, setLocation] = useState(initialData?.location || '');
  const [country, setCountry] = useState<string>(
    (initialData as any)?.country || (initialData as any)?.clientCountry || 'Colombia'
  );

  const handleClientNameChange = (val: string) => {
    setClientName(val);
    const matched = knownClients.find(c => c.name.toLowerCase() === val.trim().toLowerCase());
    if (matched) {
      if (matched.taxId) setClientNit(matched.taxId);
      if (matched.city && !location) setLocation(matched.city);
    }
  };

  // 3. Parámetros Contractuales y Financieros Oficiales (ADN Inteckno)
  const [quoteCode, setQuoteCode] = useState(initialData?.quoteCode || '');
  const [contractCode, setContractCode] = useState(initialData?.contractCode || '');
  const [currency, setCurrency] = useState<string>(initialData?.currency || 'COP');

  const handleCountryChange = (selectedCountryName: string) => {
    setCountry(selectedCountryName);
    const matched = OFFICIAL_COUNTRIES.find(
      c =>
        c.name.toLowerCase() === selectedCountryName.trim().toLowerCase() ||
        c.code.toLowerCase() === selectedCountryName.trim().toLowerCase()
    );
    if (matched) {
      setCurrency(matched.currency);
    }
  };

  const [contractAmount, setContractAmount] = useState<number>(initialData?.contractAmount || 0);
  const [advancePaymentPercentage, setAdvancePaymentPercentage] = useState<number>(initialData?.advancePaymentPercentage || 0);
  const [retentionGuaranteePercentage, setRetentionGuaranteePercentage] = useState<number>(initialData?.retentionGuaranteePercentage || 0);
  const [paymentTermsDescription, setPaymentTermsDescription] = useState<string>(
    initialData?.paymentTermsDescription || ''
  );

  // 4. Líder o Director de Proyecto
  const [supervisorName, setSupervisorName] = useState(initialData?.supervisorName || '');

  // 5. Selector en Cascada basado en el Portafolio Oficial Inteckno
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialData?.categoryId || (initialData as any)?.serviceCategory || (initialData as any)?.category || ''
  );
  const currentCategoryObj = INTECKNO_PORTFOLIO.find(p => p.category === selectedCategory) || INTECKNO_PORTFOLIO[0];
  const [selectedService, setSelectedService] = useState<string>(
    initialData?.serviceId || initialData?.serviceType || (initialData as any)?.service || ''
  );

  useEffect(() => {
    if (!initialData) return;
    const cat = initialData.categoryId || (initialData as any).serviceCategory || (initialData as any).category || '';
    const srv = initialData.serviceId || initialData.serviceType || (initialData as any).service || '';
    if (cat) setSelectedCategory(cat);
    if (srv) setSelectedService(srv);
    const existingNit = (initialData as any).clientNit || '';
    if (existingNit) {
      setClientNit(existingNit);
    } else if (initialData.clientName) {
      const matched = knownClients.find((c) => c.name.toLowerCase() === initialData.clientName!.trim().toLowerCase());
      if (matched?.taxId) setClientNit(matched.taxId);
    }
  }, [initialData, knownClients]);

  const [startDate, setStartDate] = useState(initialData?.startDate || '');
  const [endDate, setEndDate] = useState(initialData?.endDate || '');
  const [budgetCOP, setBudgetCOP] = useState<number>(initialData?.budgetPV || 0);
  const [budgetAdjustmentReason, setBudgetAdjustmentReason] = useState('');
  const [customTechParams, setCustomTechParams] = useState<Array<{ key: string; value: string }>>(
    (initialData as any)?.customTechParams || []
  );
  const initialContractRef = Number(initialData?.contractAmount || 0);
  const initialBudgetRef = Number(initialData?.budgetPV || 0);
  const isFinancialModifiedInExecution =
    Boolean(initialData) &&
    ['active', 'En ejecución', 'in_progress'].includes(String(initialData?.status || '')) &&
    (Number(contractAmount) !== initialContractRef || Number(budgetCOP) !== initialBudgetRef);

  // Parámetros Técnicos Específicos según el Servicio Seleccionado
  const [cableInterventionLengthMeters, setCableInterventionLengthMeters] = useState<number>((initialData?.dynamicData as any)?.cableInterventionLengthMeters || 0);
  const [componentIntervened, setComponentIntervened] = useState<string>((initialData?.dynamicData as any)?.componentIntervened || '');
  const [applicableStandard, setApplicableStandard] = useState<string>((initialData?.dynamicData as any)?.applicableStandard || '');
  const [measurementEquipmentName, setMeasurementEquipmentName] = useState<string>((initialData?.dynamicData as any)?.measurementEquipmentName || '');
  const [studyPhase, setStudyPhase] = useState<string>((initialData?.dynamicData as any)?.studyPhase || '');
  const [trainingTopic, setTrainingTopic] = useState<string>((initialData?.dynamicData as any)?.trainingTopic || '');

  const handleCategoryChange = (newCat: string) => {
    setSelectedCategory(newCat);
    const catObj = INTECKNO_PORTFOLIO.find(p => p.category === newCat);
    if (catObj && catObj.services.length > 0) {
      setSelectedService(catObj.services[0]);
    } else {
      setSelectedService('');
    }
  };

  const handleSelectOpportunity = (oppId: string) => {
    setSelectedOppId(oppId);
    const opp = opportunities.find(o => o.id === oppId);
    if (!opp) return;

    setName(opp.title);
    handleClientNameChange(opp.clientName);
    if (opp.country) setLocation(opp.country);
    if (opp.currency) setCurrency(opp.currency);
    if (opp.quotations?.[0]?.code) setQuoteCode(opp.quotations[0].code);
    if (opp.quotations?.[0]?.paymentTerms) setPaymentTermsDescription(opp.quotations[0].paymentTerms);
    if (opp.expectedCloseDate) setEndDate(opp.expectedCloseDate);
    if (opp.estimatedValue && opp.currency === 'COP') {
      setContractAmount(opp.estimatedValue);
      setBudgetCOP(0);
    } else if (opp.estimatedValueUSD) {
      const copVal = Math.round(opp.estimatedValueUSD * currentTrm);
      setContractAmount(opp.currency === 'USD' ? opp.estimatedValueUSD : copVal);
      setBudgetCOP(0);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let dynamicData: Record<string, any> = {
      categoryId: selectedCategory,
      serviceId: selectedService,
    };

    if (
      selectedCategory === 'MANTENIMIENTO Y MONTAJE ESPECIALIZADO' ||
      selectedCategory === 'IMPLEMENTACIÓN DE PROYECTOS EN SISTEMAS DE TRANSPORTE POR CABLE'
    ) {
      dynamicData = {
        ...dynamicData,
        cableInterventionLengthMeters: Number(cableInterventionLengthMeters) || 0,
        componentIntervened,
      };
    } else if (selectedCategory === 'INSPECCIONES Y MANTENIMIENTO PREDICTIVO') {
      dynamicData = {
        ...dynamicData,
        applicableStandard: applicableStandard.trim(),
        measurementEquipmentName: measurementEquipmentName.trim(),
      };
    } else if (
      selectedCategory === 'CONSULTORIA' ||
      selectedCategory === 'PROYECTOS ESPECIALES DE HERRAMIENTAS Y EQUIPOS'
    ) {
      dynamicData = { ...dynamicData, studyPhase };
    } else if (selectedCategory === 'FORMACIÓN TÉCNICA ESPECIALIZADA') {
      dynamicData = { ...dynamicData, trainingTopic: trainingTopic.trim() };
    }

    const finalCode = isEditing ? (initialData?.code || code.trim()) : code.trim();
    const finalCostCenter = isEditing ? (initialData?.costCenter || finalCode) : finalCode;
    const linkedOpp = opportunities.find((o) => o.id === selectedOppId);

    const projectPayload: Partial<Project> & {
      categoryId: string;
      serviceId: string;
      dynamicData: Record<string, any>;
    } = {
      code: finalCode,
      name: name.trim(),
      clientName: clientName.trim(),
      clientNit: clientNit.trim(),
      commercialContact: linkedOpp?.clientContactPerson
        ? {
            name: linkedOpp.clientContactPerson,
            email: linkedOpp.clientEmail || '',
            phone: linkedOpp.clientPhone || '',
          }
        : initialData?.commercialContact,
      categoryId: selectedCategory,
      serviceId: selectedService,
      serviceCategory: selectedCategory,
      serviceType: selectedService,
      lineOfBusiness: (
        selectedCategory.includes('CONSULTORIA') || selectedCategory.includes('HERRAMIENTAS')
          ? 'Consultoría'
          : selectedCategory.includes('INSPECCIONES')
          ? 'Diagnóstico'
          : selectedCategory.includes('IMPLEMENTACIÓN')
          ? 'Montaje'
          : 'Mantenimiento'
      ) as any,
      location: location.trim(),
      country: country.trim() || 'Colombia',
      clientCountry: country.trim() || 'Colombia',
      costCenter: finalCostCenter,
      startDate,
      endDate: endDate || startDate,
      budgetPV: Number(budgetCOP) || 0,
      contractAmount: Number(contractAmount) || 0,
      currency: currency as any,
      quoteCode: quoteCode.trim(),
      contractCode: contractCode.trim(),
      advancePaymentPercentage: Number(advancePaymentPercentage) || 0,
      retentionGuaranteePercentage: Number(retentionGuaranteePercentage) || 0,
      paymentTermsDescription: paymentTermsDescription.trim(),
      ...(isEditing
        ? {
            actualCostAC: initialData?.actualCostAC ?? 0,
            earnedValueEV: initialData?.earnedValueEV ?? 0,
            spi: initialData?.spi ?? 1.0,
            cpi: initialData?.cpi ?? null,
            cv: initialData?.cv ?? 0,
            status: initialData?.status ?? 'active',
          }
        : {
            actualCostAC: 0,
            earnedValueEV: 0,
            spi: 1.0,
            cpi: null,
            cv: 0,
            status: 'active' as const,
          }),
      supervisorName: supervisorName.trim(),
      dynamicData,
    };

    onSubmit(projectPayload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 dark:bg-blue-950/40 text-[#00668F] rounded-xl">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isEditing ? 'Editar Proyecto STC (Teleféricos)' : 'Registrar Proyecto STC (Teleféricos)'}
            </h2>
            <p className="text-xs text-slate-500">
              Configuración de proyecto, centro de costos y parámetros técnicos del portafolio STC
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('inteckno:open-module-config'))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            title="Personalizar catálogos y opciones de proyectos"
          >
            <Settings size={14} className="text-[#00668F]" />
            <span className="hidden sm:inline">Configurar Opciones</span>
          </button>
        </div>
      </div>

      {/* Precarga desde Oportunidad CRM */}
      {!isEditing && opportunities && opportunities.length > 0 && (
        <div className="p-3.5 bg-blue-50/50 dark:bg-blue-950/20 rounded-xl border border-blue-200 dark:border-blue-900/50">
          <label className="block text-xs font-semibold text-[#00668F] mb-1.5">
            Precargar datos desde Oportunidad Adjudicada del CRM (Opcional):
          </label>
          <CreatableSelect
            options={opportunities.map(opp => ({
              id: opp.id,
              name: `${opp.title} (${opp.clientName}) - $${Math.round((opp.estimatedValueUSD || 0) * currentTrm).toLocaleString('es-CO')} COP`,
              code: opp.id,
            }))}
            value={selectedOppId}
            onChange={(val) => handleSelectOpportunity(val)}
            placeholder="-- Seleccionar oportunidad comercial adjudicada --"
          />
        </div>
      )}

      {/* Portafolio en Cascada: Categoría Principal -> Servicio */}
      <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#00668F] flex items-center gap-2">
          <Compass className="w-4 h-4" />
          Portafolio de Servicios de la Empresa
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              1. Categoría Principal *
            </label>
            <CreatableSelect
              options={[
                ...INTECKNO_PORTFOLIO.map(item => ({
                  id: item.category,
                  name: item.category,
                })),
                ...(selectedCategory && !INTECKNO_PORTFOLIO.some(p => p.category === selectedCategory)
                  ? [{ id: selectedCategory, name: selectedCategory }]
                  : []),
              ]}
              value={selectedCategory}
              onChange={(val) => handleCategoryChange(val)}
              allowCustomText={true}
              placeholder="Seleccionar o buscar categoría principal..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              2. Servicio Específico *
            </label>
            <CreatableSelect
              options={[
                ...currentCategoryObj.services.map(srv => ({
                  id: srv,
                  name: srv,
                })),
                ...(selectedService && !currentCategoryObj.services.includes(selectedService)
                  ? [{ id: selectedService, name: selectedService }]
                  : []),
              ]}
              value={selectedService}
              onChange={(val) => setSelectedService(val)}
              allowCustomText={true}
              placeholder="Seleccionar o buscar servicio específico..."
            />
          </div>
        </div>

        {isFinancialModifiedInExecution && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <label className="block text-xs font-bold text-amber-300 mb-1">
              Motivo de ajuste presupuestal *
            </label>
            <input
              type="text"
              required
              value={budgetAdjustmentReason}
              onChange={(e) => setBudgetAdjustmentReason(e.target.value)}
              placeholder="Ej. Otrosí N° 1 o ajuste de cantidades en obra..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-amber-500/40 bg-slate-900 text-white"
            />
          </div>
        )}
      </div>

      {/* Información General y Contractual */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-[#00668F]" />
          Información Contractual y General
        </h3>

        {/* Fila 1: Código de Proyecto y Nombre */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Código de Proyecto *
            </label>
            <input
              type="text"
              required
              disabled={isEditing}
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              placeholder="Ej. PRJ-2026-STC-01"
              className={`w-full text-xs font-mono font-bold px-3 py-2 border rounded-lg focus:outline-none ${
                isEditing
                  ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500 cursor-not-allowed'
                  : 'text-[#00668F] border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-1 focus:ring-[#00668F]'
              }`}
            />
            {isEditing && (
              <span className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 block">
                Código inmutable en edición (1 Proyecto = 1 Centro de Costos).
              </span>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre descriptivo del Proyecto *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Recorte y empalme de cable tractor Línea A"
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Fila 2: Cliente y NIT */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <CreatableSelect
              label="Cliente / Razón Social"
              required
              value={clientName}
              onChange={(val) => handleClientNameChange(val)}
              options={knownClients.map(c => ({
                id: c.name,
                name: c.name,
                code: c.taxId ? `NIT: ${c.taxId}` : undefined,
              }))}
              placeholder="Escribe o selecciona cliente (ej. Metro de Medellín)..."
              allowCustomText={true}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              NIT / Identificación Fiscal
            </label>
            <input
              type="text"
              value={clientNit}
              onChange={(e) => setClientNit(e.target.value)}
              placeholder="Ej. 900.123.456-7"
              className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Fila 3: País + Ubicación + Líder + Centro de Costos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <CreatableSelect
              label="País de Ejecución *"
              required
              value={country}
              onChange={(val) => handleCountryChange(val)}
              options={OFFICIAL_COUNTRIES.map(c => ({
                id: c.name,
                name: `${c.flag} ${c.name}`,
                code: `${c.currency} • ${c.taxName} ${c.taxLabel}`,
              }))}
              placeholder="Seleccionar país..."
              allowCustomText={true}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Ubicación / Ciudad / Sistema
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej. Estación San Javier, Medellín"
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div>
            <CreatableSelect
              label="Líder / Director del Proyecto *"
              required
              value={supervisorName}
              onChange={(val) => setSupervisorName(val)}
              options={erpUsers.map(u => ({
                id: u.id,
                name: u.name,
                code: u.roleLabel || u.department || undefined,
              }))}
              placeholder="Seleccionar líder..."
              allowCustomText={true}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Centro de Costos (Mismo Código)
            </label>
            <input
              type="text"
              readOnly
              value={isEditing ? (initialData?.costCenter || code) : code}
              className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 cursor-not-allowed"
              title="Cada proyecto es un centro de costos con su mismo código."
            />
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
              1 Proyecto = 1 Centro de Costos
            </span>
          </div>
        </div>

        {/* Fila 4: Fechas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fecha de Inicio *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fecha Estimada de Entrega *
            </label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Bloque Contractual */}
        <ProjectContractualFields
          quoteCode={quoteCode}
          setQuoteCode={setQuoteCode}
          contractCode={contractCode}
          setContractCode={setContractCode}
          currency={currency}
          country={country}
          advancePaymentPercentage={advancePaymentPercentage}
          setAdvancePaymentPercentage={setAdvancePaymentPercentage}
          retentionGuaranteePercentage={retentionGuaranteePercentage}
          setRetentionGuaranteePercentage={setRetentionGuaranteePercentage}
          paymentTermsDescription={paymentTermsDescription}
          setPaymentTermsDescription={setPaymentTermsDescription}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-sky-950/20 border border-sky-500/20">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Valor Contrato (Venta)
            </label>
            <input
              type="number"
              min={0}
              value={contractAmount || ''}
              onChange={(e) => setContractAmount(Number(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1 block tabular-nums">
              {formatCOP(contractAmount || 0)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Presupuesto Costo Base
            </label>
            <input
              type="number"
              min={0}
              value={budgetCOP || ''}
              onChange={(e) => setBudgetCOP(Number(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 mt-1 block tabular-nums">
              {formatCOP(budgetCOP || 0)}
            </span>
          </div>
        </div>

        {isFinancialModifiedInExecution && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <label className="block text-xs font-bold text-amber-300 mb-1">
              Motivo de ajuste presupuestal *
            </label>
            <input
              type="text"
              required
              value={budgetAdjustmentReason}
              onChange={(e) => setBudgetAdjustmentReason(e.target.value)}
              placeholder="Ej. Otrosí N° 1 o ajuste de cantidades en obra..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-amber-500/40 bg-slate-900 text-white"
            />
          </div>
        )}
      </div>

      {/* Parámetros Técnicos Específicos del Servicio */}
      <ProjectCategoryFields
        selectedCategory={selectedCategory}
        cableInterventionLengthMeters={cableInterventionLengthMeters}
        setCableInterventionLengthMeters={setCableInterventionLengthMeters}
        componentIntervened={componentIntervened}
        setComponentIntervened={setComponentIntervened}
        applicableStandard={applicableStandard}
        setApplicableStandard={setApplicableStandard}
        measurementEquipmentName={measurementEquipmentName}
        setMeasurementEquipmentName={setMeasurementEquipmentName}
        studyPhase={studyPhase}
        setStudyPhase={setStudyPhase}
        trainingTopic={trainingTopic}
        setTrainingTopic={setTrainingTopic}
      />

      {/* Botones de Acción */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-5 py-2 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg transition-colors shadow-sm flex items-center gap-1.5"
        >
          <Check className="w-4 h-4" />
          <span>{isEditing ? 'Guardar Cambios' : 'Crear Proyecto STC'}</span>
        </button>
      </div>
    </form>
  );
};
