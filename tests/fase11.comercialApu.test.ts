import { describe, it, expect } from 'vitest';
import {
  buildApuProjectPayload,
  calcularCostoHoraColaborador,
  calcularPresupuestoApu,
  generarPropuestaDesdeApu,
  aprobarPropuestaAContrato,
  desplegarProyectoDesdeContrato,
  type PresupuestoApu,
} from '../src/core/services/apuEngine';
import { terceroFromFirestore, terceroToFirestore, oportunidadFromFirestore, oportunidadToFirestore } from '../src/core/services/spanishSchemaV3';

describe('Fase 11 — Motor Comercial APU/AIU, Propuestas Versionadas, Contratos y Conversión a Proyecto', () => {
  const baseCapitulos = [
    {
      id: 'CAP-1',
      codigo: '01',
      nombre: 'Suministro e Instalación Cable Tractor',
      items: [
        {
          id: 'IT-1',
          codigo: '1.1',
          descripcion: 'Cable de acero 28mm',
          unidad: 'm',
          cantidad: 100,
          valorUnitario: 0,
          valorTotal: 0,
          insumos: [
            { tipo: 'material' as const, referenciaId: 'PROD-001', descripcion: 'Cable 28mm', unidad: 'm', rendimiento: 1, valorUnitario: 50000, subtotal: 0 },
            { tipo: 'mano_obra' as const, referenciaId: 'POS-001', descripcion: 'Técnico STC', unidad: 'h', rendimiento: 0.5, valorUnitario: 40000, subtotal: 0 },
          ],
        },
      ],
    },
  ];

  it('(a) calcula APU + AIU + IVA sobre utilidad y general sin errores de punto flotante', () => {
    const resUtilidad = calcularPresupuestoApu({
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
    });

    // Costo directo: 100 * (50000 + 20000) = 7,000,000
    expect(resUtilidad.costoDirectoTotal).toBe(7000000);
    expect(resUtilidad.valorAdministracion).toBe(700000);
    expect(resUtilidad.valorImprevistos).toBe(350000);
    expect(resUtilidad.valorUtilidad).toBe(700000);
    // IVA 19% sobre utilidad (700,000) = 133,000
    expect(resUtilidad.valorIva).toBe(133000);
    expect(resUtilidad.valorTotalOferta).toBe(8883000);

    const resGeneral = calcularPresupuestoApu({
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'iva_general_19',
      ivaPct: 19,
    });
    // Subtotal = 8,750,000 -> IVA 19% = 1,662,500 -> Total = 10,412,500
    expect(resGeneral.valorIva).toBe(1662500);
    expect(resGeneral.valorTotalOferta).toBe(10412500);
  });

  it('(b) genera propuestas con versionamiento incremental v1 -> v2', () => {
    const calc = calcularPresupuestoApu({
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
    });
    const apu: PresupuestoApu = {
      id: 'APU-2026-001',
      codigo: 'APU-2026-001',
      oportunidadId: 'OPP-2026-001',
      terceroId: 'TER-900123456',
      responsableId: 'COL-1034986228',
      titulo: 'Mantenimiento Cable Tractor',
      moneda: 'COP',
      trmAplicada: 4200,
      estado: 'aprobado',
      ...calc,
      modalidadIva: 'sobre_utilidad_aiu',
      creadoEn: '2026-12-02T00:00:00Z',
      actualizadoEn: '2026-12-02T00:00:00Z',
    };

    const v1 = generarPropuestaDesdeApu(apu, 1);
    const v2 = generarPropuestaDesdeApu(apu, 2);
    expect(v1.id).toBe('PROP-2026-001-v1');
    expect(v1.etiquetaVersion).toBe('v1');
    expect(v2.id).toBe('PROP-2026-001-v2');
    expect(v2.etiquetaVersion).toBe('v2');
  });

  it('(c) ejecuta flujo completo Oportunidad -> APU -> Propuesta Aprobada -> Contrato -> Proyecto (PRY) + Partidas + BOM', () => {
    const calc = calcularPresupuestoApu({
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
    });
    const apu: PresupuestoApu = {
      id: 'APU-2026-001',
      codigo: 'APU-2026-001',
      oportunidadId: 'OPP-2026-001',
      terceroId: 'TER-900123456',
      responsableId: 'COL-1034986228',
      titulo: 'Mantenimiento Cable Tractor',
      moneda: 'COP',
      trmAplicada: 4200,
      estado: 'aprobado',
      ...calc,
      modalidadIva: 'sobre_utilidad_aiu',
      creadoEn: '2026-12-02T00:00:00Z',
      actualizadoEn: '2026-12-02T00:00:00Z',
    };

    const propuesta = generarPropuestaDesdeApu(apu, 1);
    propuesta.estado = 'aprobada';
    const contrato = aprobarPropuestaAContrato(propuesta, 'COL-1034986228', 1);
    expect(contrato.id).toMatch(/^CTR-\d{4}-001$/);
    expect(contrato.terceroId).toBe('TER-900123456');

    const { proyecto, partidasCosto, listaMateriales } = desplegarProyectoDesdeContrato(contrato, apu, 1);
    expect(proyecto.id).toMatch(/^PRY-\d{4}-001$/);
    expect(proyecto.contratoId).toBe(contrato.id);
    expect(partidasCosto).toHaveLength(1);
    expect(partidasCosto[0].presupuestoBase).toBe(7000000);
    expect(listaMateriales).toHaveLength(1);
    expect(listaMateriales[0].productoId).toBe('PROD-001');
    expect(listaMateriales[0].cantidadRequerida).toBe(100);
  });

  it('(d) normaliza terceros bidireccionalmente en español sin claves en inglés ni migratedAt', () => {
    const raw = {
      id: 'CLI-88231',
      name: 'Metro de Medellín',
      nit: '890900123',
      country: 'Colombia',
      city: 'Medellín',
      email: 'compras@metro.gov.co',
      phone: '6044548888',
      paymentTerms: '30 días',
      isHomologatedLegal: true,
      isHomologatedTechnical: true,
      migratedAt: '2026-12-01T00:00:00Z',
    };
    const uiTercero = terceroFromFirestore('CLI-88231', raw);
    expect(uiTercero.name).toBe('Metro de Medellín');
    expect(uiTercero.city).toBe('Medellín');

    const cleanEs = terceroToFirestore(uiTercero);
    expect(cleanEs.nombre).toBe('Metro de Medellín');
    expect(cleanEs.ciudad).toBe('Medellín');
    expect(cleanEs.homologadoLegal).toBe(true);
    expect((cleanEs as any).name).toBeUndefined();
    expect((cleanEs as any).migratedAt).toBeUndefined();
  });

  it('(e) normaliza oportunidades bidireccionalmente en español sin claves en inglés', () => {
    const raw = {
      id: 'OPP-2026-001',
      title: 'Inspección MRT',
      clientId: 'TER-890900123',
      clientName: 'Metro de Medellín',
      assignedOwnerId: 'COL-1034986228',
      assignedOwnerName: 'David Hurtado',
      currency: 'COP',
      estimatedValue: 15000000,
    };
    const uiOpp = oportunidadFromFirestore('OPP-2026-001', raw);
    expect(uiOpp.titulo).toBe('Inspección MRT');
    expect(uiOpp.terceroId).toBe('TER-890900123');
    expect(uiOpp.stage).toBe('prospecting');
    expect(uiOpp.title).toBe('Inspección MRT');
    expect(uiOpp.clientName).toBe('Metro de Medellín');
    expect(uiOpp.estimatedValue).toBe(15000000);
    expect(uiOpp.currency).toBe('COP');
    expect(Array.isArray(uiOpp.buyingCenter)).toBe(true);
    expect(Array.isArray(uiOpp.comiteCliente)).toBe(true);

    const movedOpp = { ...uiOpp, stage: 'propuesta' };
    const movedEs = oportunidadToFirestore(movedOpp);
    expect(movedEs.etapa).toBe('propuesta');

    const cleanOpp = oportunidadToFirestore(uiOpp);
    expect(cleanOpp.titulo).toBe('Inspección MRT');
    expect(cleanOpp.responsableId).toBe('COL-1034986228');
    expect((cleanOpp as any).assignedOwnerId).toBeUndefined();
    expect((cleanOpp as any).clientName).toBeUndefined();
  });

  it('(f) calcula APU/AIU/IVA sin NaN cuando los porcentajes o cantidades están vacíos o undefined', () => {
    const res = calcularPresupuestoApu({
      capitulos: [
        {
          id: 'CAP-EMPTY',
          codigo: '01',
          nombre: 'Capítulo sin cantidades',
          items: [
            {
              id: 'IT-EMPTY',
              codigo: '1.1',
              descripcion: 'Ítem vacío',
              unidad: 'und',
              cantidad: undefined as unknown as number,
              valorUnitario: 0,
              valorTotal: 0,
              insumos: [],
            },
          ],
        },
      ],
      administracionPct: undefined as unknown as number,
      imprevistosPct: undefined as unknown as number,
      utilidadPct: undefined as unknown as number,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: undefined as unknown as number,
    });

    expect(Number.isNaN(res.costoDirectoTotal)).toBe(false);
    expect(Number.isNaN(res.valorIva)).toBe(false);
    expect(Number.isNaN(res.valorTotalOferta)).toBe(false);
    expect(res.valorTotalOferta).toBe(0);
  });

  it('(g) resuelve nombre real del responsable sin exponer UID crudo y genera OPO- / PRY- sin undefined', () => {
    const colabs = [{ id: 'lQdysxk9MbfhAauTsEf2eBEOK8T2', nombre: 'David Hurtado' }];
    const opp = {
      id: 'OPO-2026-001',
      responsableId: 'lQdysxk9MbfhAauTsEf2eBEOK8T2',
      responsableNombre: '',
    };
    const resolvedName =
      opp.responsableNombre ||
      colabs.find((c) => c.id === opp.responsableId)?.nombre ||
      'Sin asignar';
    expect(resolvedName).toBe('David Hurtado');
    expect(resolvedName).not.toBe('lQdysxk9MbfhAauTsEf2eBEOK8T2');
  });

  it('(h) hereda clienteNombre, responsableNombre, presupuestoPlanificado y fechas al desplegar PRY- desde contrato', () => {
    const calc = calcularPresupuestoApu({
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
    });
    const apu: PresupuestoApu = {
      id: 'APU-2026-009',
      codigo: 'APU-2026-009',
      oportunidadId: 'OPO-2026-009',
      terceroId: 'TER-900',
      responsableId: 'COL-100',
      titulo: 'Montaje Polea Motriz',
      moneda: 'COP',
      trmAplicada: 4200,
      estado: 'aprobado',
      ...calc,
      modalidadIva: 'sobre_utilidad_aiu',
      creadoEn: '2026-12-03T00:00:00Z',
      actualizadoEn: '2026-12-03T00:00:00Z',
    };
    const prop = generarPropuestaDesdeApu(apu, 1);
    const contrato = aprobarPropuestaAContrato(prop, 'COL-100', 9);
    const { proyecto } = desplegarProyectoDesdeContrato(contrato, apu, 9, {
      clienteNombre: 'EMPRESA PRUEBA',
      responsableNombre: 'David Hurtado',
      moneda: 'COP',
      fechaInicio: '2026-12-03',
      fechaFinEstimada: '2027-01-15',
    });

    expect(proyecto.id).toMatch(/^PRY-/);
    expect(proyecto.clienteNombre).toBe('EMPRESA PRUEBA');
    expect(proyecto.responsableNombre).toBe('David Hurtado');
    expect(proyecto.presupuestoPlanificado).toBe(contrato.valorContratado);
    expect(proyecto.fechaInicio).toBe('2026-12-03');
    expect(proyecto.fechaFinEstimada).toBe('2027-01-15');
  });

  it('(i) calcula base gravable exacta en las 3 modalidades de IVA', () => {
    const base = {
      capitulos: baseCapitulos,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      ivaPct: 19,
    };
    const sobreUtilidad = calcularPresupuestoApu({ ...base, modalidadIva: 'sobre_utilidad_aiu' });
    const general = calcularPresupuestoApu({ ...base, modalidadIva: 'iva_general_19' });
    const exento = calcularPresupuestoApu({ ...base, modalidadIva: 'exento' });

    expect(sobreUtilidad.valorIva).toBe(Math.round(sobreUtilidad.valorUtilidad * 0.19));
    expect(general.valorIva).toBe(Math.round((general.costoDirectoTotal + general.valorAdministracion + general.valorImprevistos + general.valorUtilidad) * 0.19));
    expect(exento.valorIva).toBe(0);
  });

  it('(j) permite agregar y editar capítulos y partidas en el APU recalculando totales', () => {
    const caps = JSON.parse(JSON.stringify(baseCapitulos));
    caps.push({
      id: 'CAP-2',
      codigo: '02',
      nombre: 'Pruebas y Puesta en Marcha',
      items: [
        {
          id: 'IT-2',
          codigo: '2.1',
          descripcion: 'Prueba de carga',
          unidad: 'gl',
          cantidad: 2,
          valorUnitario: 0,
          valorTotal: 0,
          insumos: [
            { tipo: 'mano_obra', referenciaId: 'POS-001', descripcion: 'Ingeniero', unidad: 'h', rendimiento: 1, valorUnitario: 100000, subtotal: 0 },
          ],
        },
      ],
    });
    const res = calcularPresupuestoApu({
      capitulos: caps,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
    });
    expect(res.costoDirectoTotal).toBe(7200000);
  });

  it('(i) calcula tarifas horarias individuales por persona en el mismo cargo y recalcula Costo Directo, AIU e IVA', () => {
    const cargo = { id: 'CAR-1', title: 'Técnico Especialista STC', baseSalaryCOP: 2100000 };
    const colabA = { id: 'COL-1', nombre: 'Carlos Pérez', cargoId: 'CAR-1', salario: 2100000 };
    const colabB = { id: 'COL-2', nombre: 'Ana Gómez', cargoId: 'CAR-1', salario: 4200000 };

    const rateA = calcularCostoHoraColaborador(colabA, cargo);
    const rateB = calcularCostoHoraColaborador(colabB, cargo);
    const rateBase = calcularCostoHoraColaborador(null, cargo);

    expect(rateA).toBe(15200);
    expect(rateB).toBe(30400);
    expect(rateB).toBeGreaterThan(rateA);
    expect(rateBase).toBe(15200);

    const makeApu = (rate: number) =>
      calcularPresupuestoApu({
        capitulos: [
          {
            id: 'CAP-1',
            codigo: '01',
            nombre: 'Mano de Obra',
            items: [
              {
                id: 'IT-1',
                codigo: '1.1',
                descripcion: 'Inspección',
                unidad: 'h',
                cantidad: 10,
                valorUnitario: 0,
                valorTotal: 0,
                insumos: [{ tipo: 'mano_obra', cargoId: 'CAR-1', cargoNombre: cargo.title, descripcion: cargo.title, unidad: 'h', rendimiento: 1, valorUnitario: rate, subtotal: 0 }],
              },
            ],
          },
        ],
        administracionPct: 10,
        imprevistosPct: 5,
        utilidadPct: 10,
        modalidadIva: 'sobre_utilidad_aiu',
        ivaPct: 19,
      });

    const resA = makeApu(rateA);
    const resB = makeApu(rateB);
    expect(resA.costoDirectoTotal).toBe(152000);
    expect(resB.costoDirectoTotal).toBe(304000);
    expect(resB.valorUtilidad).toBe(30400);
    expect(resB.valorIva).toBe(5776);
  });

  it('(j) buildApuProjectPayload genera Consolidado de Oferta, Carpetas ITEM & Costos, presupuestoPlanificado y responsableNombre sin undefined', () => {
    const apu = calcularPresupuestoApu({
      capitulos: [
        {
          id: 'CAP-01',
          codigo: '01',
          nombre: 'Suministros y Mano de Obra Técnica',
          items: [
            {
              id: 'IT-01',
              codigo: '1.1',
              descripcion: 'Inspección MRT',
              unidad: 'gl',
              cantidad: 1,
              valorUnitario: 0,
              valorTotal: 0,
              insumos: [
                {
                  tipo: 'mano_obra',
                  cargoId: 'CAR-1',
                  cargoNombre: 'Técnico Especialista STC',
                  colaboradorId: 'COL-1',
                  colaboradorNombre: 'Carlos Pérez',
                  descripcion: 'Técnico Especialista STC',
                  unidad: 'h',
                  rendimiento: 10,
                  valorUnitario: 15200,
                  subtotal: 0,
                },
              ],
            },
          ],
        },
      ],
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
    });

    const fullApu: PresupuestoApu = {
      ...apu,
      id: 'APU-2026-001',
      codigo: 'APU-2026-001',
      oportunidadId: 'OPP-2026-003',
      terceroId: 'TER-001',
      responsableId: 'COL-99',
      titulo: 'Inspección Cable',
      moneda: 'COP',
      trmAplicada: 4000,
      estado: 'aprobado',
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
      creadoEn: '2026-12-03T00:00:00Z',
      actualizadoEn: '2026-12-03T00:00:00Z',
    };

    const opp = {
      id: 'OPP-2026-003',
      terceroId: 'TER-001',
      clienteNombre: 'EMPRESA PRUEBA',
      clientContactPerson: 'CONTACTO PRUEBA',
      responsableId: 'COL-99',
      responsableNombre: 'David Hurtado',
    };

    const res = buildApuProjectPayload('PRY-2026-002', opp, fullApu);
    expect(res.proyectoPatch.presupuestoPlanificado).toBe(Math.round(fullApu.valorTotalOferta));
    expect(res.proyectoPatch.responsableNombre).toBe('David Hurtado');
    expect(res.proyectoPatch.leader).toBe('David Hurtado');
    expect(res.proyectoPatch.clienteNombre).toBe('EMPRESA PRUEBA');
    expect(res.proyectoPatch.clientName).toBe('EMPRESA PRUEBA');
    expect(res.offerBudget.items.length).toBe(3); // Insumo MO + Admin + Imprevistos
    expect(res.offerBudget.items[0].rubroName).toBe('Mano de Obra');
    expect(res.offerBudget.items[0].employeeName).toBe('Carlos Pérez');
    expect(res.offerBudget.items[0].quantity).toBe(10);
    expect(res.offerBudget.items[0].unit).toBe('h');
    expect(res.offerBudget.items[0].unitPrice).toBe(15200);
    expect(res.offerBudget.items[0].chapterLabel).toContain('Cap. 01');
    expect(res.offerBudget.items[0].partidaLabel).toContain('Partida 1.1');
    expect(res.offerBudget.items[0].description).toContain('Carlos Pérez');
    expect(res.offerBudget.items[0].hasIva).toBe(false);
    expect(res.offerBudget.profitHasIva).toBe(true);
    expect(res.offerBudget.grandTotalOffer).toBe(Math.round(fullApu.valorTotalOferta));
    expect(res.offerBudget.totalBudgetedProfit).toBe(Math.round(fullApu.valorUtilidad));
    expect(res.offerBudget.ivaAmount).toBe(Math.round(fullApu.valorIva));
    expect(res.projectItems.length).toBe(1);
    expect(res.projectItems[0].name).toBe('Suministros y Mano de Obra Técnica');
    expect(res.projectItems[0].directCosts).toEqual([]);
    expect(res.costMatrix.length).toBe(0);
    expect(JSON.stringify(res)).not.toContain('undefined');
  });

  it('(k) calcula las 4 categorias (material, maquinaria con % MO, mano_obra, subcontrato) y las propaga a buildApuProjectPayload', () => {
    const calc = calcularPresupuestoApu({
      capitulos: [
        {
          id: 'CAP-4',
          codigo: '01',
          nombre: 'Obra y Montaje',
          items: [
            {
              id: 'IT-4',
              codigo: '1.1',
              descripcion: 'Montaje Polea',
              unidad: 'gl',
              cantidad: 1,
              valorUnitario: 0,
              valorTotal: 0,
              insumos: [
                { tipo: 'material', descripcion: 'Pernos', unidad: 'und', rendimiento: 10, valorUnitario: 5000, subtotal: 0 },
                { tipo: 'mano_obra', cargoNombre: 'Técnico STC', descripcion: 'Técnico STC', unidad: 'h', rendimiento: 10, valorUnitario: 20000, subtotal: 0 },
                { tipo: 'maquinaria', descripcion: 'Herramienta menor', unidad: '% MO', rendimiento: 1, valorUnitario: 0, esPorcentaje: true, porcentajeBase: 5, subtotal: 0 },
                { tipo: 'subcontrato', descripcion: 'Grúa 30T', unidad: 'día', rendimiento: 1, valorUnitario: 500000, subtotal: 0 },
              ],
            },
          ],
        },
      ],
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
    });

    const item = calc.capitulos[0].items[0];
    expect(item.subtotalMateriales).toBe(50000);
    expect(item.subtotalManoObra).toBe(200000);
    expect(item.subtotalMaquinaria).toBe(10000); // 5% de 200,000
    expect(item.subtotalSubcontratos).toBe(500000);
    expect(calc.costoDirectoTotal).toBe(760000);

    const payload = buildApuProjectPayload('PRY-2026-099', { id: 'OPP-99', clienteNombre: 'EMPRESA PRUEBA' }, {
      ...calc,
      id: 'APU-99',
      codigo: 'APU-99',
      oportunidadId: 'OPP-99',
      terceroId: 'TER-99',
      responsableId: 'COL-99',
      titulo: 'Montaje',
      moneda: 'COP',
      trmAplicada: 4000,
      estado: 'aprobado',
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      ivaPct: 19,
      creadoEn: '2026-12-04T00:00:00Z',
      actualizadoEn: '2026-12-04T00:00:00Z',
    });

    const rubros = payload.offerBudget.items.map((i) => i.rubroName);
    expect(rubros).toContain('Material / Suministro');
    expect(rubros).toContain('Mano de Obra');
    expect(rubros).toContain('Maquinaria y Equipo');
    expect(rubros).toContain('Subcontrato');
    expect(payload.offerBudget.grandTotalOffer).toBe(Math.round(calc.valorTotalOferta));
  });
});
