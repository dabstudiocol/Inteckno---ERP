export type TipoInsumoApu = 'material' | 'mano_obra' | 'equipo_herramienta' | 'subcontrato';
export type ModalidadIvaApu = 'sobre_utilidad_aiu' | 'iva_general_19' | 'exento';

export interface InsumoApu {
  tipo: TipoInsumoApu;
  referenciaId?: string;
  cargoId?: string;
  cargoNombre?: string;
  colaboradorId?: string;
  colaboradorNombre?: string;
  descripcion: string;
  unidad: string;
  rendimiento: number;
  valorUnitario: number;
  subtotal: number;
}

export interface ItemApu {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  valorUnitario: number;
  valorTotal: number;
  insumos: InsumoApu[];
}

export interface CapituloApu {
  id: string;
  codigo: string;
  nombre: string;
  items: ItemApu[];
}

export interface PresupuestoApu {
  id: string;
  codigo: string;
  oportunidadId: string;
  terceroId: string;
  responsableId: string;
  titulo: string;
  moneda: 'COP' | 'USD';
  trmAplicada: number;
  estado: 'borrador' | 'revision_tecnica' | 'aprobado';
  capitulos: CapituloApu[];
  costoDirectoTotal: number;
  administracionPct: number;
  imprevistosPct: number;
  utilidadPct: number;
  valorAdministracion: number;
  valorImprevistos: number;
  valorUtilidad: number;
  modalidadIva: ModalidadIvaApu;
  ivaPct: number;
  valorIva: number;
  valorTotalOferta: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface PropuestaComercial {
  id: string;
  codigo: string;
  oportunidadId: string;
  presupuestoId: string;
  terceroId: string;
  version: number;
  etiquetaVersion: string;
  estado: 'borrador' | 'enviada' | 'en_negociacion' | 'aprobada' | 'rechazada';
  alcanceTecnico: string;
  exclusiones: string;
  tiempoEntregaDias: number;
  validezOfertaDias: number;
  formaPago: string;
  garantia: string;
  resumenEconomico: {
    costoDirectoTotal: number;
    administracionPct: number;
    imprevistosPct: number;
    utilidadPct: number;
    valorIva: number;
    valorTotalOferta: number;
    capitulosSnapshot: CapituloApu[];
  };
  fechaEnvio?: string;
  fechaAprobacion?: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ContratoComercial {
  id: string;
  codigo: string;
  numeroContratoCliente?: string;
  oportunidadId: string;
  propuestaId: string;
  presupuestoId: string;
  terceroId: string;
  responsableId: string;
  objetoContractual: string;
  valorContratado: number;
  valorIva: number;
  valorTotal: number;
  fechaInicio: string;
  fechaFin: string;
  plazoDias: number;
  estado: 'pendiente_firma' | 'activo' | 'en_ejecucion' | 'liquidado' | 'suspendido';
  hitosFacturacion: Array<{
    id: string;
    descripcion: string;
    porcentaje: number;
    valor: number;
    estado: 'pendiente' | 'facturado' | 'pagado';
  }>;
  proyectoId?: string;
  creadoEn: string;
  actualizadoEn: string;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export function calcularCostoHoraColaborador(colaborador: any, cargo?: any): number {
  if (colaborador) {
    const precalc = Number(colaborador.costoHora ?? colaborador.valorHora ?? colaborador.hourlyRate ?? 0);
    if (precalc > 0) return Math.round(precalc);

    const salario = Number(
      colaborador.salarioBase ?? colaborador.salario ?? colaborador.monthlyBaseSalary ?? colaborador.salary ?? 0
    );
    if (salario > 0) {
      const factor = Number(colaborador.customFactorPrestacional ?? colaborador.factorPrestacional ?? cargo?.factorPrestacional ?? 1.52) || 1.52;
      const horasMes = Number(colaborador.horasMes ?? cargo?.horasMes ?? 210) || 210;
      return Math.round((salario * factor) / horasMes);
    }
  }

  if (cargo) {
    const cargoRate = Number(cargo.costoHora ?? cargo.tarifaHora ?? cargo.valorHora ?? 0);
    if (cargoRate > 0) return Math.round(cargoRate);

    const cargoSalary = Number(cargo.baseSalaryCOP ?? cargo.baseSalary ?? cargo.salarioBase ?? cargo.salario ?? 0);
    if (cargoSalary > 0) {
      return Math.round((cargoSalary * 1.52) / 210);
    }
  }

  return 0;
}

export function calcularPresupuestoApu(input: {
  capitulos: CapituloApu[];
  administracionPct: number;
  imprevistosPct: number;
  utilidadPct: number;
  modalidadIva: ModalidadIvaApu;
  ivaPct?: number;
}) {
  let costoDirectoTotal = 0;

  const capitulos = (input.capitulos || []).map((cap) => {
    const items = (cap.items || []).map((it) => {
      const insumos = (it.insumos || []).map((ins) => {
        const subtotal = round2((Number(ins.rendimiento) || 0) * (Number(ins.valorUnitario) || 0));
        return { ...ins, subtotal };
      });
      const valorUnitario = round2(insumos.reduce((acc, ins) => acc + ins.subtotal, 0));
      const valorTotal = round2(valorUnitario * (Number(it.cantidad) || 0));
      costoDirectoTotal = round2(costoDirectoTotal + valorTotal);
      return { ...it, insumos, valorUnitario, valorTotal };
    });
    return { ...cap, items };
  });

  const adminPct = Number(input.administracionPct) || 0;
  const impPct = Number(input.imprevistosPct) || 0;
  const utilPct = Number(input.utilidadPct) || 0;
  const ivaPct = input.ivaPct !== undefined ? Number(input.ivaPct) : 19;

  const valorAdministracion = round2(costoDirectoTotal * (adminPct / 100));
  const valorImprevistos = round2(costoDirectoTotal * (impPct / 100));
  const valorUtilidad = round2(costoDirectoTotal * (utilPct / 100));

  const subtotalAntesIva = round2(costoDirectoTotal + valorAdministracion + valorImprevistos + valorUtilidad);

  let valorIva = 0;
  if (input.modalidadIva === 'sobre_utilidad_aiu') {
    valorIva = round2(valorUtilidad * (ivaPct / 100));
  } else if (input.modalidadIva === 'iva_general_19') {
    valorIva = round2(subtotalAntesIva * (ivaPct / 100));
  }

  const valorTotalOferta = round2(subtotalAntesIva + valorIva);

  return {
    capitulos,
    costoDirectoTotal,
    valorAdministracion,
    valorImprevistos,
    valorUtilidad,
    ivaPct,
    valorIva,
    valorTotalOferta,
  };
}

export function generarPropuestaDesdeApu(
  apu: PresupuestoApu,
  version: number,
  alcanceTecnico = '',
  exclusiones = ''
): PropuestaComercial {
  const now = new Date().toISOString();
  const baseCode = apu.codigo.replace(/^APU-/, 'PROP-');
  const etiquetaVersion = `v${version}`;
  const codigo = `${baseCode}-${etiquetaVersion}`;
  return {
    id: codigo,
    codigo,
    oportunidadId: apu.oportunidadId,
    presupuestoId: apu.id,
    terceroId: apu.terceroId,
    version,
    etiquetaVersion,
    estado: 'borrador',
    alcanceTecnico: alcanceTecnico || apu.titulo,
    exclusiones,
    tiempoEntregaDias: 45,
    validezOfertaDias: 30,
    formaPago: '40% anticipo, 60% contra entrega',
    garantia: '12 meses sobre defectos de fabricación e instalación',
    resumenEconomico: {
      costoDirectoTotal: apu.costoDirectoTotal,
      administracionPct: apu.administracionPct,
      imprevistosPct: apu.imprevistosPct,
      utilidadPct: apu.utilidadPct,
      valorIva: apu.valorIva,
      valorTotalOferta: apu.valorTotalOferta,
      capitulosSnapshot: JSON.parse(JSON.stringify(apu.capitulos)),
    },
    creadoEn: now,
    actualizadoEn: now,
  };
}

export function aprobarPropuestaAContrato(
  propuesta: PropuestaComercial,
  responsableId: string,
  seq = 1
): ContratoComercial {
  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const codigo = `CTR-${year}-${String(seq).padStart(3, '0')}`;
  const valorTotal = propuesta.resumenEconomico.valorTotalOferta;
  const valorIva = propuesta.resumenEconomico.valorIva;
  const valorContratado = round2(valorTotal - valorIva);

  return {
    id: codigo,
    codigo,
    oportunidadId: propuesta.oportunidadId,
    propuestaId: propuesta.id,
    presupuestoId: propuesta.presupuestoId,
    terceroId: propuesta.terceroId,
    responsableId,
    objetoContractual: propuesta.alcanceTecnico,
    valorContratado,
    valorIva,
    valorTotal,
    fechaInicio: now.slice(0, 10),
    fechaFin: now.slice(0, 10),
    plazoDias: propuesta.tiempoEntregaDias,
    estado: 'activo',
    hitosFacturacion: [
      { id: 'HIT-1', descripcion: 'Anticipo Contractual (40%)', porcentaje: 40, valor: round2(valorTotal * 0.4), estado: 'pendiente' },
      { id: 'HIT-2', descripcion: 'Entrega Final y Acta (60%)', porcentaje: 60, valor: round2(valorTotal * 0.6), estado: 'pendiente' },
    ],
    creadoEn: now,
    actualizadoEn: now,
  };
}

export function desplegarProyectoDesdeContrato(
  contrato: ContratoComercial,
  apu: PresupuestoApu,
  seq = 1,
  extras?: {
    clienteNombre?: string;
    responsableNombre?: string;
    fechaInicio?: string;
    fechaFinEstimada?: string;
    moneda?: string;
  }
) {
  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const proyectoId = `PRY-${year}-${String(seq).padStart(3, '0')}`;
  const defaultEnd = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  const proyecto = {
    id: proyectoId,
    codigo: proyectoId,
    nombre: contrato.objetoContractual,
    terceroId: contrato.terceroId,
    clienteNombre: extras?.clienteNombre || '',
    contratoId: contrato.id,
    propuestaId: contrato.propuestaId || '',
    oportunidadId: contrato.oportunidadId || apu.oportunidadId || '',
    presupuestoId: apu.id,
    responsableId: contrato.responsableId,
    responsableNombre: extras?.responsableNombre || '',
    valorContrato: contrato.valorContratado,
    presupuestoPlanificado: contrato.valorContratado,
    presupuesto: contrato.valorContratado,
    moneda: extras?.moneda || apu.moneda || 'COP',
    fechaInicio: extras?.fechaInicio || now.split('T')[0],
    fechaFinEstimada: extras?.fechaFinEstimada || defaultEnd,
    estado: 'en_ejecucion',
    creadoEn: now,
    actualizadoEn: now,
  };

  const partidasCosto = apu.capitulos.map((cap, idx) => ({
    id: `PTO-${String(idx + 1).padStart(3, '0')}`,
    proyectoId,
    codigo: cap.codigo,
    nombre: cap.nombre,
    presupuestoBase: round2(cap.items.reduce((acc, it) => acc + it.valorTotal, 0)),
    costoReal: 0,
  }));

  const listaMateriales: Array<{
    id: string;
    proyectoId: string;
    productoId?: string;
    descripcion: string;
    unidad: string;
    cantidadRequerida: number;
    valorUnitario: number;
  }> = [];

  let matSeq = 1;
  apu.capitulos.forEach((cap) => {
    cap.items.forEach((it) => {
      it.insumos
        .filter((ins) => ins.tipo === 'material')
        .forEach((ins) => {
          listaMateriales.push({
            id: `EBOM-${String(matSeq++).padStart(3, '0')}`,
            proyectoId,
            productoId: ins.referenciaId,
            descripcion: ins.descripcion,
            unidad: ins.unidad,
            cantidadRequerida: round2(ins.rendimiento * it.cantidad),
            valorUnitario: ins.valorUnitario,
          });
        });
    });
  });

  const staffingInicial: Array<{
    id: string;
    proyectoId: string;
    cargoId: string;
    cargoNombre: string;
    colaboradorId?: string;
    colaboradorNombre?: string;
    horasEstimadas: number;
    valorHora: number;
  }> = [];

  let staffSeq = 1;
  apu.capitulos.forEach((cap) => {
    cap.items.forEach((it) => {
      it.insumos
        .filter((ins) => ins.tipo === 'mano_obra')
        .forEach((ins) => {
          const entry: {
            id: string;
            proyectoId: string;
            cargoId: string;
            cargoNombre: string;
            colaboradorId?: string;
            colaboradorNombre?: string;
            horasEstimadas: number;
            valorHora: number;
          } = {
            id: `STF-${String(staffSeq++).padStart(3, '0')}`,
            proyectoId,
            cargoId: ins.cargoId || ins.referenciaId || '',
            cargoNombre: ins.cargoNombre || ins.descripcion,
            horasEstimadas: round2(ins.rendimiento * it.cantidad),
            valorHora: ins.valorUnitario,
          };
          if (ins.colaboradorId) entry.colaboradorId = ins.colaboradorId;
          if (ins.colaboradorNombre) entry.colaboradorNombre = ins.colaboradorNombre;
          staffingInicial.push(entry);
        });
    });
  });

  return { proyecto, partidasCosto, listaMateriales, staffingInicial };
}
