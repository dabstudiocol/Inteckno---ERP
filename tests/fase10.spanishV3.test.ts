import { describe, it, expect } from 'vitest';
import {
  COLECCIONES_V3,
  SUBCOLECCIONES_PROYECTO_V3,
  toColaboradorId,
  toTerceroId,
  toSaldoInventarioId,
  toReadableSeqId,
  mergeUsuarioYColaborador,
  colaboradorFromFirestore,
  colaboradorToFirestore,
} from '../src/core/services/spanishSchemaV3';

describe('Esquema Canónico en Español V3 & SSOT', () => {
  it('define todas las colecciones y subcolecciones en español', () => {
    expect(COLECCIONES_V3.colaboradores).toBe('colaboradores');
    expect(COLECCIONES_V3.usuarios).toBe('usuarios');
    expect(COLECCIONES_V3.terceros).toBe('terceros');
    expect(COLECCIONES_V3.proyectos).toBe('proyectos');
    expect(COLECCIONES_V3.saldosInventario).toBe('saldos_inventario');
    expect(COLECCIONES_V3.ordenesCompra).toBe('ordenes_compra');
    expect(COLECCIONES_V3.inspeccionesSst).toBe('inspecciones_sst');
    expect(SUBCOLECCIONES_PROYECTO_V3.partidasCosto).toBe('partidas_costo');
    expect(SUBCOLECCIONES_PROYECTO_V3.otrosies).toBe('otrosies');
    expect(SUBCOLECCIONES_PROYECTO_V3.listaMateriales).toBe('lista_materiales');
  });

  it('genera IDs legibles de negocio deterministas', () => {
    expect(toColaboradorId('1034986228')).toBe('COL-1034986228');
    expect(toTerceroId('900123456-1')).toBe('TER-9001234561');
    expect(toSaldoInventarioId('BOD-MED-01', 'PROD-001')).toBe('BOD-MED-01__PROD-001');
    expect(toReadableSeqId('PRY', 2026, 1)).toBe('PRY-2026-001');
    expect(toReadableSeqId('FIN', 2026, 12, 4)).toBe('FIN-2026-0012');
  });

  it('fusiona usuarios/{uid} + colaboradores/{colaboradorId} como SSOT sin sobrescribir datos reales', () => {
    const merged = mergeUsuarioYColaborador(
      {
        id: 'uid-123',
        email: 'sistemas@inteckno.com',
        role: 'admin_sistemas',
        address: 'Calle 24 Sur #38-40',
        city: 'Envigado, Antioquia',
        birthDate: '2004-01-29',
        bloodType: 'A+',
      },
      {
        id: 'COL-1034986228',
        name: 'Sistemas Inteckno',
        department: 'Sistemas y Tecnología',
        position: 'Administrador de Sistemas & TI',
        photoUrl: 'https://example.com/foto.jpg',
        cedula: '1034986228',
      }
    );

    expect(merged.id).toBe('uid-123');
    expect(merged.employeeId).toBe('COL-1034986228');
    expect(merged.nationalId).toBe('1034986228');
    expect(merged.address).toBe('Calle 24 Sur #38-40');
    expect(merged.city).toBe('Envigado, Antioquia');
    expect(merged.birthDate).toBe('2004-01-29');
    expect(merged.bloodType).toBe('A+');
    expect(merged.photoUrl).toBe('https://example.com/foto.jpg');
  });

  it('hidrata colaboradores 100% en español y serializa sin duplicar claves en inglés', () => {
    const rawEs = {
      id: 'COL-1034986228',
      usuarioAuthUid: 'lQdysxk9MbfhAauTsEf2eBEOK8T2',
      cedula: '1034986228',
      nombre: 'Sistemas Inteckno',
      correo: 'sistemas@inteckno.com',
      telefono: '+57 3207871541',
      fotoUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      colorAvatar: '#E7FA70',
      direccion: 'Calle 24 Sur #38-40',
      ciudad: 'Medellín, Antioquia',
      fechaNacimiento: '2004-01-29',
      grupoSanguineo: 'A+',
      contactoEmergenciaNombre: 'Luis Fernando Hurtado',
      contactoEmergenciaTelefono: '+57 300 999 0000',
      cargo: 'Administrador de Sistemas & TI',
      area: 'Sistemas y Tecnología',
      tipoContrato: 'medio_tiempo',
      salario: 1200000,
    };

    const uiEmp = colaboradorFromFirestore('COL-1034986228', rawEs);
    expect(uiEmp.name).toBe('Sistemas Inteckno');
    expect(uiEmp.photoUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect(uiEmp.birthDate).toBe('2004-01-29');
    expect(uiEmp.bloodType).toBe('A+');

    const merged = mergeUsuarioYColaborador({ id: 'lQdysxk9MbfhAauTsEf2eBEOK8T2', colaboradorId: 'COL-1034986228' }, uiEmp);
    expect(merged.name).toBe('Sistemas Inteckno');
    expect(merged.photoUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect(merged.address).toBe('Calle 24 Sur #38-40');

    const serialized = colaboradorToFirestore(uiEmp);
    expect(serialized.nombre).toBe('Sistemas Inteckno');
    expect(serialized.fotoUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect((serialized as any).name).toBeUndefined();
    expect((serialized as any).photoUrl).toBeUndefined();
  });

  it('reemplaza placeholders ("Usuario Inteckno", "#00668F") por datos reales de colaboradores/COL-1034986228', () => {
    const merged = mergeUsuarioYColaborador(
      { id: 'lQdysxk9MbfhAauTsEf2eBEOK8T2', name: 'Usuario Inteckno', avatarColor: '#00668F', colaboradorId: 'COL-1034986228' },
      {
        id: 'COL-1034986228',
        nombre: 'Sistemas Inteckno',
        fotoUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        colorAvatar: '#E7FA70',
        cedula: '1034986228',
        telefono: '+57 3207871541',
        fechaNacimiento: '2004-01-29',
        grupoSanguineo: 'A+',
        ciudad: 'Medellín, Antioquia',
      }
    );
    expect(merged.name).toBe('Sistemas Inteckno');
    expect(merged.avatarColor).toBe('#E7FA70');
    expect(merged.photoUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect(merged.nationalId).toBe('1034986228');
    expect(merged.phone).toBe('+57 3207871541');
    expect(merged.birthDate).toBe('2004-01-29');
    expect(merged.bloodType).toBe('A+');
    expect(merged.city).toBe('Medellín, Antioquia');
  });
});
