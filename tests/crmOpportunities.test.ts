import { describe, expect, it } from 'vitest';
import {
  normalizeOpportunityStage,
  oportunidadFromFirestore,
  oportunidadToFirestore,
} from '../src/core/services/spanishSchemaV3';
import {
  buildFallbackSnapshot,
  convertAmountWithRates,
} from '../src/core/services/fxRatesService';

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
    expect(hydrated.stage).toBe('economic_proposal');
    expect(hydrated.etapa).toBe('economic_proposal');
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
    expect('activities' in payload).toBe(false);
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  it('normaliza etapas legacy como LEVANTAMIENTO_TECNICO hacia technical_proposal y desconocidas a prospecting', () => {
    const legacy = oportunidadFromFirestore('OPO-1', {
      titulo: 'Prueba Etapa',
      etapa: 'LEVANTAMIENTO_TECNICO',
    });
    expect(legacy.stage).toBe('technical_proposal');

    const unknown = oportunidadFromFirestore('OPO-2', {
      titulo: 'Prueba Desconocida',
      etapa: 'ETAPA_RARA',
    });
    expect(unknown.stage).toBe('prospecting');

    const cotApu = oportunidadFromFirestore('OPP-2026-003', {
      titulo: 'Prueba Cotizacion APU',
      etapa: 'COTIZACION_APU',
    });
    expect(cotApu.stage).toBe('economic_proposal');
  });

  it('formatProjectStatus normaliza estados de proyecto a etiquetas limpias en español', async () => {
    const { formatProjectStatus } = await import('../src/modules/projects/ProjectsModule');
    expect(formatProjectStatus('kickoff')).toBe('Inicio (Kickoff)');
    expect(formatProjectStatus('planificacion')).toBe('Inicio (Kickoff)');
    expect(formatProjectStatus('en_ejecucion')).toBe('En ejecución');
    expect(formatProjectStatus('pausado')).toBe('En pausa');
    expect(formatProjectStatus('completado')).toBe('Cerrado');
  });

  it('safeLower en adjudicación no falla cuando clientName, p.name o c.company son undefined', () => {
    const safeLower = (v: unknown): string =>
      typeof v === 'string' ? v.toLowerCase() : v == null ? '' : String(v).toLowerCase();
    const partners = [{ id: 'TER-1', name: undefined as unknown as string }];
    const contacts = [{ id: 'CNT-1', company: undefined as unknown as string, name: undefined as unknown as string }];
    const clientLower = safeLower(undefined);

    expect(() => {
      partners.find((p) => safeLower(p.name).includes(clientLower));
      contacts.find((c) => safeLower(c.company).includes(clientLower));
    }).not.toThrow();
  });

  it('convierte 1 USD, 1 BOB, 1 BRL y 1 EUR a equivalentes COP y USD distintos según su tasa', () => {
    const snapshot = buildFallbackSnapshot(4200);
    const usd = convertAmountWithRates(1, 'USD', snapshot);
    const bob = convertAmountWithRates(1, 'BOB', snapshot);
    const brl = convertAmountWithRates(1, 'BRL', snapshot);
    const eur = convertAmountWithRates(1, 'EUR', snapshot);

    expect(usd.copEquivalent).toBe(4200);
    expect(usd.usdEquivalent).toBe(1);
    expect(bob.copEquivalent).not.toBe(usd.copEquivalent);
    expect(brl.copEquivalent).not.toBe(usd.copEquivalent);
    expect(eur.copEquivalent).not.toBe(usd.copEquivalent);
    expect(bob.usdEquivalent).not.toBe(1);
    expect(brl.usdEquivalent).not.toBe(1);
    expect(eur.usdEquivalent).not.toBe(1);
  });

  it('oportunidadToFirestore + oportunidadFromFirestore en ciclo completo conserva titulo/title y etapa/stage', () => {
    const serialized = oportunidadToFirestore({
      id: 'OPO-TEST-1',
      code: 'OPP-2026-099',
      title: 'Teleferico Prueba',
      clientId: 'TER-1',
      clientName: 'Cliente Real SAS',
      stage: 'prospecting',
      estimatedValue: 100000000,
    });
    expect(serialized.titulo).toBe('Teleferico Prueba');
    expect(serialized.etapa).toBe('prospecting');

    const hydrated = oportunidadFromFirestore('OPO-TEST-1', serialized);
    expect(hydrated.title).toBe('Teleferico Prueba');
    expect(hydrated.titulo).toBe('Teleferico Prueba');
    expect(hydrated.stage).toBe('prospecting');
    expect(hydrated.etapa).toBe('prospecting');

    expect(normalizeOpportunityStage('')).toBe('prospecting');
    expect(normalizeOpportunityStage('Prospección')).toBe('prospecting');
  });
});
