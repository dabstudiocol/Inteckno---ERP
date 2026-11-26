// Fachada de compatibilidad para Microsoft 365 / Graph API
export * from './m365/m365Auth';
export * from './m365/m365Calendar';
export * from './m365/m365Tasks';
export * from './m365/m365Directory';
export * from './m365/m365Files';
export * from './m365/m365ExcelSync';
export { INITIAL_OFFICIAL_EXCEL_CATALOG } from '../config/officialExcelCatalog';
