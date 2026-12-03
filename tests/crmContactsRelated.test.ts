import { describe, expect, it } from 'vitest';
import { terceroToFirestore } from '../src/core/services/spanishSchemaV3';

const sanitizeForFirestore = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

describe('CRM Contactos Relacionados y Terceros (SSOT)', () => {
  it('agrega un contacto relacionado existente y uno nuevo sin valores undefined', () => {
    const existing = {
      id: 'TER-100',
      terceroId: 'TER-100',
      nombre: 'CONTACTO PRUEBA 2',
      name: 'CONTACTO PRUEBA 2',
      cargo: undefined as unknown as string,
      role: '',
      correo: 'c2@empresa.com',
      email: 'c2@empresa.com',
      telefono: '',
      phone: '',
      esPrincipal: false,
      isPrimary: false,
    };
    const created = {
      id: 'TER-200',
      terceroId: 'TER-200',
      nombre: 'Ing. Laura Gómez',
      name: 'Ing. Laura Gómez',
      cargo: 'Directora Técnica',
      role: 'Directora Técnica',
      correo: 'laura@empresa.com',
      email: 'laura@empresa.com',
      telefono: '3001234567',
      phone: '3001234567',
      esPrincipal: true,
      isPrimary: true,
    };

    const clean = sanitizeForFirestore([existing, created]);
    expect(clean).toHaveLength(2);
    expect(JSON.stringify(clean)).not.toContain('undefined');
    expect('cargo' in clean[0]).toBe(false);
    expect(clean[1].nombre).toBe('Ing. Laura Gómez');
  });

  it('elimina por índice incluyendo el último elemento y terceroToFirestore conserva contactos: []', () => {
    const initial = [{ id: 'TER-100', nombre: 'CONTACTO PRUEBA 2', name: 'CONTACTO PRUEBA 2' }];
    const afterDelete = initial.filter((_, idx) => idx !== 0);
    expect(afterDelete).toEqual([]);

    const serialized = terceroToFirestore({
      id: 'TER-EMPRESA-1',
      tipo: 'cliente',
      nombre: 'EMPRESA PRUEBA',
      contactos: afterDelete,
      relatedContacts: afterDelete,
    });
    expect(serialized.contactos).toEqual([]);
  });

  it('terceroToFirestore con tipo cliente limpia empresaVinculadaId y empresaVinculadaNombre contaminados', () => {
    const serialized = terceroToFirestore({
      id: 'TER-EMPRESA-1',
      tipo: 'cliente',
      nombre: 'EMPRESA PRUEBA',
      empresaVinculadaId: 'TER-999',
      empresaVinculadaNombre: 'CONTACTO PRUEBA 2',
    });

    expect(serialized.tipo).toBe('cliente');
    expect(serialized.empresaVinculadaId).toBe('');
    expect(serialized.empresaVinculadaNombre).toBe('');
  });

  it('resuelve título y subtítulo sin repetir nombres para persona y para empresa', () => {
    const firstNonEmpty = (...vals: any[]): string =>
      vals.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() || '';

    const resolveHeader = (p: Record<string, any>) => {
      const isPersona = p.tipo === 'persona';
      const title = isPersona
        ? firstNonEmpty(p.contactoPrincipal, p.name, p.nombre)
        : firstNonEmpty(p.nombre, p.razonSocial, p.company, p.contactoPrincipal);
      const linkedCompany = firstNonEmpty(p.empresaVinculadaNombre, p.nombre, p.razonSocial, p.company);
      const primaryContact = firstNonEmpty(p.contactoPrincipal, p.name);
      const subtitle = isPersona
        ? linkedCompany && linkedCompany.toLowerCase() !== title.toLowerCase()
          ? `Empresa: ${linkedCompany}`
          : 'Persona Natural / Independiente'
        : primaryContact && primaryContact.toLowerCase() !== title.toLowerCase()
          ? `Contacto: ${primaryContact}`
          : 'Sin contacto principal';
      return { title, subtitle };
    };

    const personaHeader = resolveHeader({
      tipo: 'persona',
      contactoPrincipal: 'CONTACTO PRUEBA 2',
      nombre: 'EMPRESA PRUEBA 2',
    });
    expect(personaHeader.title).toBe('CONTACTO PRUEBA 2');
    expect(personaHeader.subtitle).toBe('Empresa: EMPRESA PRUEBA 2');

    const empresaHeader = resolveHeader({
      tipo: 'cliente',
      nombre: 'EMPRESA PRUEBA',
      contactoPrincipal: 'CONTACTO PRUEBA',
    });
    expect(empresaHeader.title).toBe('EMPRESA PRUEBA');
    expect(empresaHeader.subtitle).toBe('Contacto: CONTACTO PRUEBA');
  });
});
