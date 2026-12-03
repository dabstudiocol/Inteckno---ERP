import { describe, expect, it } from 'vitest';
import {
  oportunidadFromFirestore,
  oportunidadToFirestore,
} from '../src/core/services/spanishSchemaV3';

describe('CRM Pipeline de Oportunidades (SSOT V3)', () => {
  it('genera ID OPO-... cuando no viene id y serializa sin campos undefined', () => {
    const payload = oportunidadToFirestore({
      title: 'Mantenimiento Teleférico Línea K',
      clientId: 'TER-1001',
      clientName: 'Metro de Medellín',
      estimatedValue: 250000000,
      stage: 'prospeccion',
      notes: undefined,
    });

    expect(String(payload.id).startsWith('OPO-')).toBe(true);
    expect(payload.terceroId).toBe('TER-1001');
    expect(payload.clienteNombre).toBe('Metro de Medellín');
    expect(payload.etapa).toBe('prospeccion');
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  it('conserva cambio de etapa y vinculación con terceroId en ida y vuelta Firestore', () => {
    const serialized = oportunidadToFirestore({
      id: 'OPO-2026-045',
      titulo: 'Inspección MRT Cable Principal',
      terceroId: 'TER-2002',
      clienteNombre: 'EMPRESA PRUEBA',
      etapa: 'propuesta_enviada',
      probabilidadCierre: 60,
    });

    const hydrated = oportunidadFromFirestore('OPO-2026-045', serialized);
    expect(hydrated.id).toBe('OPO-2026-045');
    expect(hydrated.stage).toBe('propuesta_enviada');
    expect(hydrated.etapa).toBe('propuesta_enviada');
    expect(hydrated.terceroId).toBe('TER-2002');
    expect(hydrated.clientId).toBe('TER-2002');
    expect(hydrated.clientName).toBe('EMPRESA PRUEBA');
  });

  it('separa clienteNombre y contactoNombre cuando el tercero preseleccionado es una empresa', () => {
    const partner = {
      id: 'TER-EMPRESA-99',
      tipo: 'cliente',
      nombre: 'EMPRESA PRUEBA',
      contactoPrincipal: 'CONTACTO PRUEBA',
    };
    const isPersona = partner.tipo === 'persona';
    const clienteNombre = isPersona ? partner.contactoPrincipal : partner.nombre;
    const contactoNombre = partner.contactoPrincipal;

    const serialized = oportunidadToFirestore({
      title: 'Suministro Poleas STC',
      terceroId: partner.id,
      clienteNombre,
      contactoNombre,
      notes: undefined,
    });

    expect(serialized.terceroId).toBe('TER-EMPRESA-99');
    expect(serialized.clienteNombre).toBe('EMPRESA PRUEBA');
    expect(serialized.contactoNombre).toBe('CONTACTO PRUEBA');
    expect(JSON.stringify(serialized)).not.toContain('undefined');
  });

  it('oportunidadToFirestore no incluye claves legacy en inglés ni falla con campos opcionales undefined', () => {
    const cleanStr = (v: unknown): string =>
      typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
    expect(cleanStr(undefined)).toBe('');

    const payload = oportunidadToFirestore({
      title: 'Inspección Cable',
      stage: 'prospeccion',
      estimatedValue: 1000000,
      clientName: 'EMPRESA PRUEBA',
      source: undefined,
      notes: undefined,
      cableType: undefined,
      expectedCloseDate: undefined,
    });

    expect('title' in payload).toBe(false);
    expect('stage' in payload).toBe(false);
    expect('estimatedValue' in payload).toBe(false);
    expect('clientName' in payload).toBe(false);
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });
});
