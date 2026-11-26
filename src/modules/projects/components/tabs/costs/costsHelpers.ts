import { CostMatrixItem, ProjectOfferBudget, ProjectOfferBudgetItem } from '../../../../../types/ProjectSchema';

export function recalculateOfferBudget(
  items: ProjectOfferBudgetItem[],
  profitVal: number,
  taxRate: number,
  profitHasIva: boolean = true
): ProjectOfferBudget {
  const normalizedItems = items.map((it) => ({
    ...it,
    hasIva: it.hasIva === false ? false : true,
  }));
  const totalBudgetedCost = normalizedItems.reduce((acc, it) => acc + (Number(it.budgetPlanned) || 0), 0);
  const totalBudgetedProfit = Number(profitVal) || 0;
  const subtotal = totalBudgetedCost + totalBudgetedProfit;
  const taxableItemsSum = normalizedItems
    .filter((it) => it.hasIva !== false)
    .reduce((acc, it) => acc + (Number(it.budgetPlanned) || 0), 0);
  const taxableBase = taxableItemsSum + (profitHasIva ? totalBudgetedProfit : 0);
  const ivaAmount = Math.round(taxableBase * taxRate);
  return {
    items: normalizedItems,
    totalBudgetedCost,
    totalBudgetedProfit,
    profitHasIva,
    subtotal,
    ivaAmount,
    grandTotalOffer: subtotal + ivaAmount,
  };
}

export const INTECKNO_OFFICIAL_CATEGORIES: {
  key: CostMatrixItem['category'];
  label: string;
  shortLabel: string;
  color: string;
  defaultUnit: string;
  allowedUnits: string[];
  conceptPlaceholder: string;
  defaultCostType: 'directo' | 'indirecto';
  showProrrateo: boolean;
  notesPlaceholder: string;
}[] = [
  {
    key: 'mano_obra_itk',
    label: 'Mano de Obra ITK (Horas-Hombre)',
    shortLabel: 'Mano de Obra ITK',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultUnit: 'Horas',
    allowedUnits: ['Horas', 'Días', 'Meses', 'Turno'],
    conceptPlaceholder: 'ej. Ingeniero Residente / Técnico Empalmador ITK',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Planilla MO cuadrilla corte quincenal',
  },
  {
    key: 'mano_obra_externa',
    label: 'Mano de Obra Externa / Especialistas',
    shortLabel: 'MO Externa',
    color: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultUnit: 'Horas',
    allowedUnits: ['Horas', 'Días', 'Servicio', 'Turno'],
    conceptPlaceholder: 'ej. Especialista Alineación Láser / Soldador 6G Certificado',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Factura honorarios especialista externo',
  },
  {
    key: 'viaticos_transporte',
    label: 'Transporte, Pasajes & Viáticos',
    shortLabel: 'Viáticos & Movilidad',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    defaultUnit: 'Viaje',
    allowedUnits: ['Viaje', 'Días', 'Pasaje', 'Pernocta', 'Ruta', 'Global'],
    conceptPlaceholder: 'ej. Tiquetes Aéreos Medellín-Bucaramanga / Hotel Chicamocha / Camioneta 4x4',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Legalización viáticos cuadrilla comisión de servicio',
  },
  {
    key: 'consumibles_taller',
    label: 'Consumibles de Taller & EPP',
    shortLabel: 'Consumibles',
    color: 'bg-orange-50 text-orange-700 border-orange-200',
    defaultUnit: 'unid',
    allowedUnits: ['unid', 'gal', 'kg', 'm', 'kit', 'Lote', 'Global'],
    conceptPlaceholder: 'ej. Discos de corte / Desengrasante dieléctrico / Arnés dieléctrico',
    defaultCostType: 'directo',
    showProrrateo: false,
    notesPlaceholder: 'ej. Comprobante almacén taller central',
  },
  {
    key: 'inspeccion_mrt',
    label: 'Inspección Electromagnética Cables (MRT)',
    shortLabel: 'MRT Cables',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    defaultUnit: 'm',
    allowedUnits: ['m', 'km', 'Cable', 'Servicio', 'Jornada'],
    conceptPlaceholder: 'ej. Ensayo MRT Intron Cable Portador-Tractor 52mm',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Informe técnico y certificado Nivel II MRT',
  },
  {
    key: 'ensayos_end',
    label: 'Ensayos No Destructivos (END / NDT)',
    shortLabel: 'Ensayos END',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    defaultUnit: 'Punto',
    allowedUnits: ['Punto', 'Elemento', 'unid', 'Servicio', 'Jornada'],
    conceptPlaceholder: 'ej. Tintas penetrantes y partículas magnéticas en balancines y ejes',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Registro de inspección END según norma UNE-EN',
  },
  {
    key: 'analisis_vibraciones',
    label: 'Análisis de Vibraciones & Tribología',
    shortLabel: 'Vibraciones',
    color: 'bg-teal-50 text-teal-700 border-teal-200',
    defaultUnit: 'Punto',
    allowedUnits: ['Punto', 'Equipo', 'Servicio', 'Muestra'],
    conceptPlaceholder: 'ej. Espectro de vibración en reductor principal Flender y motor',
    defaultCostType: 'directo',
    showProrrateo: false,
    notesPlaceholder: 'ej. Reporte diagnóstico predictivo de rodamientos',
  },
  {
    key: 'termografia',
    label: 'Termografía Infrarroja',
    shortLabel: 'Termografía',
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    defaultUnit: 'Tablero',
    allowedUnits: ['Tablero', 'Punto', 'Servicio', 'Jornada'],
    conceptPlaceholder: 'ej. Barrido termográfico tableros de potencia y control variadores',
    defaultCostType: 'directo',
    showProrrateo: false,
    notesPlaceholder: 'ej. Termogramas con diferencial de temperatura',
  },
  {
    key: 'repuestos_fabricacion',
    label: 'Materiales, Repuestos & Fabricación',
    shortLabel: 'Repuestos & Piezas',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultUnit: 'unid',
    allowedUnits: ['unid', 'm', 'kg', 'Juego', 'Lote'],
    conceptPlaceholder: 'ej. Rodamiento SKF 23140-CC / Guarnición de volante / Mordaza DT-104',
    defaultCostType: 'directo',
    showProrrateo: false,
    notesPlaceholder: 'ej. Certificado de calidad del fabricante (Mill Test Certificate)',
  },
  {
    key: 'subcontratos_gruas',
    label: 'Subcontratos Especializados / Grúas',
    shortLabel: 'Subcontratos / Grúas',
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    defaultUnit: 'Hora',
    allowedUnits: ['Hora', 'Día', 'Servicio', 'Turno', 'Global'],
    conceptPlaceholder: 'ej. Grúa telescópica 70 Ton maniobra pilona / Transporte cama baja',
    defaultCostType: 'directo',
    showProrrateo: true,
    notesPlaceholder: 'ej. Plan de izaje y póliza contractual del operador',
  },
  {
    key: 'imprevistos_contingencia',
    label: 'Imprevistos & Contingencia de Obra',
    shortLabel: 'Imprevistos',
    color: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    defaultUnit: 'Global',
    allowedUnits: ['Global', 'Porcentaje', 'Evento'],
    conceptPlaceholder: 'ej. Fondo de contingencia por condiciones climáticas en montaña',
    defaultCostType: 'indirecto',
    showProrrateo: false,
    notesPlaceholder: 'ej. Aprobación expresa de Gerencia de Proyectos',
  },
];

export function getCategoryMeta(cat: string) {
  if (!cat) return INTECKNO_OFFICIAL_CATEGORIES[0];
  const cleanCat = cat.trim().toLowerCase();

  const matchByKey = INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key.toLowerCase() === cleanCat);
  if (matchByKey) return matchByKey;

  const matchByLabel = INTECKNO_OFFICIAL_CATEGORIES.find(
    (c) => c.label.toLowerCase() === cleanCat || c.shortLabel.toLowerCase() === cleanCat
  );
  if (matchByLabel) return matchByLabel;

  if (cleanCat.includes('viatic') || cleanCat.includes('pasaje') || cleanCat.includes('transporte')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'viaticos_transporte')!;
  }
  if (cleanCat.includes('itk') || (cleanCat.includes('mano') && !cleanCat.includes('extern'))) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'mano_obra_itk')!;
  }
  if (cleanCat.includes('extern')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'mano_obra_externa')!;
  }
  if (cleanCat.includes('consumibl') || cleanCat.includes('taller')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'consumibles_taller')!;
  }
  if (cleanCat.includes('mrt') || cleanCat.includes('cable')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'inspeccion_mrt')!;
  }
  if (cleanCat.includes('end') || cleanCat.includes('ensayo') || cleanCat.includes('ndt')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'ensayos_end')!;
  }
  if (cleanCat.includes('vibrac') || cleanCat.includes('tribolog')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'analisis_vibraciones')!;
  }
  if (cleanCat.includes('termogra')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'termografia')!;
  }
  if (cleanCat.includes('repuesto') || cleanCat.includes('fabricac') || cleanCat.includes('material')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'repuestos_fabricacion')!;
  }
  if (cleanCat.includes('subcontrat') || cleanCat.includes('grua')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'subcontratos_gruas')!;
  }
  if (cleanCat.includes('imprevist') || cleanCat.includes('contingenc')) {
    return INTECKNO_OFFICIAL_CATEGORIES.find((c) => c.key === 'imprevistos_contingencia')!;
  }

  return {
    key: cat as any,
    label: cat,
    shortLabel: cat,
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    defaultUnit: 'unid',
    allowedUnits: ['unid', 'Horas', 'Días', 'Global', 'Servicio'],
    conceptPlaceholder: 'ej. Concepto o proveedor...',
    defaultCostType: 'directo' as const,
    showProrrateo: true,
    notesPlaceholder: 'Observaciones de obra...',
  };
}

export function getItemDisplayName(code?: string, name?: string) {
  if (!code && !name) return 'Sin ITEM asignado';
  if (code && name) return `${code} - ${name}`;
  return code || name || 'Sin ITEM';
}

export function formatThousands(val: number | string | undefined | null): string {
  if (val === undefined || val === null || val === '' || val === 0) return '';
  const numStr = String(val).replace(/\D/g, '');
  if (!numStr) return '';
  return Number(numStr).toLocaleString('es-CO');
}

export function parseThousands(str: string): number {
  if (!str) return 0;
  const clean = str.replace(/\./g, '').replace(/,/g, '').replace(/\D/g, '');
  return clean ? Number(clean) : 0;
}
