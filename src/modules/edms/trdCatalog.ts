import type { DocumentItem } from '../../types';

export interface TrdSeriesItem {
  id: string;
  code: string;
  name: string;
  retentionYears: number;
  disposition: 'conservacion_total' | 'eliminacion' | 'seleccion';
}

export const TRD_SERIES_CATALOG: TrdSeriesItem[] = [
  { id: 'TRD-01', code: '100-01', name: 'Actas, Contratos y Otrosíes', retentionYears: 20, disposition: 'conservacion_total' },
  { id: 'TRD-02', code: '200-01', name: 'Procedimientos y Calidad ISO 9001', retentionYears: 10, disposition: 'seleccion' },
  { id: 'TRD-03', code: '300-01', name: 'Planos STC y Memorias de Cálculo', retentionYears: 25, disposition: 'conservacion_total' },
  { id: 'TRD-04', code: '400-01', name: 'Certificados HSEQ, Alturas y Calibración', retentionYears: 20, disposition: 'conservacion_total' },
  { id: 'TRD-05', code: '500-01', name: 'Manuales Técnicos de Operación y Mantenimiento', retentionYears: 15, disposition: 'seleccion' },
  { id: 'TRD-06', code: '600-01', name: 'Pliegos y Licitaciones', retentionYears: 5, disposition: 'eliminacion' },
];

export const CATEGORY_LABELS: Record<DocumentItem['category'], string> = {
  planos: 'Planos Técnicos',
  certificados_hseq: 'Certificados HSEQ',
  manuales_stc: 'Manuales STC',
  actas_contratos: 'Actas y Contratos',
  procedimientos: 'Procedimientos ISO',
  pliegos_licitacion: 'Pliegos y Licitación',
};

export function normalizeEdmsDoc(doc: DocumentItem) {
  return {
    ...doc,
    docScope: doc.docScope ?? ('corporate_edms' as const),
    docCode: doc.docCode || doc.code || doc.id,
    isoStatus: doc.isoStatus ?? ('Borrador' as const),
    versionNumber: doc.versionNumber ?? 1,
    confidentiality: doc.confidentiality ?? ('publico_interno' as const),
  };
}

export function exportIsoMasterListCsv(docs: DocumentItem[]): void {
  const headers = [
    'Codigo Documento',
    'Titulo',
    'Categoria',
    'Estado ISO 9001',
    'Version',
    'Serie TRD',
    'Retencion (Anos)',
    'Disposicion Final',
    'Confidencialidad',
    'Fecha',
    'Responsable',
  ];

  const rows = docs.map((raw) => {
    const d = normalizeEdmsDoc(raw);
    return [
      d.docCode,
      d.title,
      d.categoryLabel || CATEGORY_LABELS[d.category] || d.category,
      d.isoStatus,
      `v${d.versionNumber}`,
      d.trdSeriesId || 'N/A',
      String(d.retentionYears ?? ''),
      d.disposition || 'N/A',
      d.confidentiality,
      d.date,
      d.uploadedBy,
    ].map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `Listado_Maestro_ISO9001_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
