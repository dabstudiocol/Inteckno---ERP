export interface ScadaTelemetryReading {
  assetId: string;
  horometerHours: number;
  cyclesCount: number;
  timestamp: string;
}

export interface NiifJournalEntry {
  date: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  reference: string;
}

export function ingestScadaTelemetry(reading: ScadaTelemetryReading): ScadaTelemetryReading {
  return {
    ...reading,
    horometerHours: Math.max(0, reading.horometerHours),
    cyclesCount: Math.max(0, reading.cyclesCount),
  };
}

export function exportNiifAccountingJournalCsv(entries: NiifJournalEntry[]): string {
  const header = 'Fecha,Cuenta,NombreCuenta,Debito,Credito,Referencia';
  const rows = entries.map(
    (e) => `${e.date},${e.accountCode},"${e.accountName}",${e.debit},${e.credit},"${e.reference}"`
  );
  return [header, ...rows].join('\n');
}
