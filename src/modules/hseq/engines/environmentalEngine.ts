/**
 * environmentalEngine.ts
 * Motor puro de cálculo de huella de carbono (CO2e) por tipo de combustible
 * y validación de gestores ambientales autorizados (ISO 14001 / RESPEL Dec. 1076).
 * Sin dependencias de React ni Firebase.
 */

import { EnvironmentalManager } from '../../../types/hseq';

export const EMISSION_FACTORS_KG_CO2E = {
  diesel: 2.68, // kg CO2e / litro
  gasolina: 2.31, // kg CO2e / litro
  kwh: 0.164, // kg CO2e / kWh (factor matriz eléctrica Colombia)
} as const;

export interface CarbonFootprintInput {
  dieselLiters?: number;
  gasolinaLiters?: number;
  kwh?: number;
}

export interface CarbonFootprintResult {
  dieselCo2Kg: number;
  gasolinaCo2Kg: number;
  electricityCo2Kg: number;
  totalCo2Kg: number;
  totalCo2Tons: number;
}

export interface ManagerValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Calcula las emisiones de CO2e diferenciadas por combustible y energía eléctrica.
 */
export function computeCarbonFootprint(input: CarbonFootprintInput): CarbonFootprintResult {
  const diesel = Math.max(0, Number(input.dieselLiters) || 0);
  const gasolina = Math.max(0, Number(input.gasolinaLiters) || 0);
  const kwh = Math.max(0, Number(input.kwh) || 0);

  const dieselCo2Kg = Number((diesel * EMISSION_FACTORS_KG_CO2E.diesel).toFixed(2));
  const gasolinaCo2Kg = Number((gasolina * EMISSION_FACTORS_KG_CO2E.gasolina).toFixed(2));
  const electricityCo2Kg = Number((kwh * EMISSION_FACTORS_KG_CO2E.kwh).toFixed(2));
  const totalCo2Kg = Number((dieselCo2Kg + gasolinaCo2Kg + electricityCo2Kg).toFixed(2));
  const totalCo2Tons = Number((totalCo2Kg / 1000).toFixed(4));

  return {
    dieselCo2Kg,
    gasolinaCo2Kg,
    electricityCo2Kg,
    totalCo2Kg,
    totalCo2Tons,
  };
}

/**
 * Valida si un gestor ambiental autorizado tiene licencia vigente a la fecha dada.
 */
export function validateEnvironmentalManager(
  manager: EnvironmentalManager | undefined | null,
  today: string = new Date().toISOString().slice(0, 10)
): ManagerValidationResult {
  if (!manager) {
    return {
      valid: false,
      reason: 'Debe seleccionar un gestor ambiental autorizado registrado.',
    };
  }
  if (!manager.licenseNumber || !manager.licenseNumber.trim()) {
    return {
      valid: false,
      reason: `El gestor ${manager.name} no tiene número de licencia ambiental registrado.`,
    };
  }
  if (!manager.validUntil || manager.validUntil < today) {
    return {
      valid: false,
      reason: `La licencia ambiental del gestor ${manager.name} venció el ${manager.validUntil || 'sin fecha'}.`,
    };
  }
  return { valid: true };
}
