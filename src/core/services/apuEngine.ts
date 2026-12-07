import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import { COLECCIONES_V3, SUBCOLECCIONES_PROYECTO_V3 } from './spanishSchemaV3';

export type TipoInsumoApu = 'material' | 'maquinaria' | 'mano_obra' | 'equipo_herramienta' | 'subcontrato';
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
  esPorcentaje?: boolean;
  porcentajeBase?: number;
  subtotal: number;
}

export interface ItemApu {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  cuadrilla?: string;
  jornadaHoras?: number;
  rendimiento?: string;
  consumoMO?: string;
  supuestosTecnicos?: string[];
  subtotalMateriales?: number;
  subtotalMaquinaria?: number;
  subtotalManoObra?: number;
  subtotalSubcontratos?: number;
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
  moneda?: string;
  resumenEconomico: {
    costoDirectoTotal: number;
    administracionPct: number;
    imprevistosPct: number;
    utilidadPct: number;
    valorAdministracion?: number;
    valorImprevistos?: number;
    valorUtilidad?: number;
    modalidadIva?: ModalidadIvaApu;
    ivaPct?: number;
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
      const manoObraBase = round2(
        (it.insumos || [])
          .filter((ins) => ins.tipo === 'mano_obra' && !ins.esPorcentaje)
          .reduce((acc, ins) => acc + (Number(ins.rendimiento) || 0) * (Number(ins.valorUnitario) || 0), 0)
      );
      const insumos = (it.insumos || []).map((ins) => {
        const subtotal =
          ins.esPorcentaje && Number(ins.porcentajeBase) > 0
            ? round2(manoObraBase * (Number(ins.porcentajeBase) / 100))
            : round2((Number(ins.rendimiento) || 0) * (Number(ins.valorUnitario) || 0));
        return { ...ins, subtotal };
      });
      const subtotalMateriales = round2(insumos.filter((i) => i.tipo === 'material').reduce((a, b) => a + b.subtotal, 0));
      const subtotalMaquinaria = round2(
        insumos.filter((i) => i.tipo === 'maquinaria' || i.tipo === 'equipo_herramienta').reduce((a, b) => a + b.subtotal, 0)
      );
      const subtotalManoObra = round2(insumos.filter((i) => i.tipo === 'mano_obra').reduce((a, b) => a + b.subtotal, 0));
      const subtotalSubcontratos = round2(insumos.filter((i) => i.tipo === 'subcontrato').reduce((a, b) => a + b.subtotal, 0));
      const valorUnitario = round2(subtotalMateriales + subtotalMaquinaria + subtotalManoObra + subtotalSubcontratos);
      const valorTotal = round2(valorUnitario * (Number(it.cantidad) || 0));
      costoDirectoTotal = round2(costoDirectoTotal + valorTotal);
      return {
        ...it,
        insumos,
        subtotalMateriales,
        subtotalMaquinaria,
        subtotalManoObra,
        subtotalSubcontratos,
        valorUnitario,
        valorTotal,
      };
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
  return JSON.parse(JSON.stringify({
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
    moneda: apu.moneda || 'COP',
    resumenEconomico: {
      costoDirectoTotal: apu.costoDirectoTotal,
      administracionPct: apu.administracionPct,
      imprevistosPct: apu.imprevistosPct,
      utilidadPct: apu.utilidadPct,
      valorAdministracion: apu.valorAdministracion,
      valorImprevistos: apu.valorImprevistos,
      valorUtilidad: apu.valorUtilidad,
      modalidadIva: apu.modalidadIva,
      ivaPct: apu.ivaPct,
      valorIva: apu.valorIva,
      valorTotalOferta: apu.valorTotalOferta,
      capitulosSnapshot: JSON.parse(JSON.stringify(apu.capitulos)),
    },
    creadoEn: now,
    actualizadoEn: now,
  }));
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

  const plazoDias = Math.max(30, Number(propuesta.tiempoEntregaDias) || 30);
  const fechaFin = new Date(Date.now() + plazoDias * 86400000).toISOString().slice(0, 10);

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
    fechaFin,
    plazoDias,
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
          const matEntry: {
            id: string;
            proyectoId: string;
            productoId?: string;
            descripcion: string;
            unidad: string;
            cantidadRequerida: number;
            valorUnitario: number;
          } = {
            id: `EBOM-${String(matSeq++).padStart(3, '0')}`,
            proyectoId,
            descripcion: ins.descripcion,
            unidad: ins.unidad,
            cantidadRequerida: round2(ins.rendimiento * it.cantidad),
            valorUnitario: ins.valorUnitario,
          };
          if (ins.referenciaId) matEntry.productoId = ins.referenciaId;
          listaMateriales.push(matEntry);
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

const stripUndefinedDeep = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));

export function buildApuProjectPayload(
  proyectoId: string,
  oportunidad: any,
  apu: PresupuestoApu,
  propuesta?: PropuestaComercial | null
) {
  const now = new Date().toISOString();
  const responsableId = oportunidad?.responsableId || apu.responsableId || '';
  const responsableNombre = oportunidad?.responsableNombre || oportunidad?.ownerName || '';
  const terceroId = oportunidad?.terceroId || oportunidad?.clientId || apu.terceroId || '';
  const contactName = String(oportunidad?.clientContactPerson || oportunidad?.contactoNombre || '').trim().toLowerCase();
  const rawEmpresa =
    oportunidad?.empresaNombre ||
    oportunidad?.companyName ||
    oportunidad?.razonSocial ||
    oportunidad?.clienteNombre ||
    oportunidad?.company ||
    oportunidad?.clientName ||
    '';
  const clienteNombre =
    contactName && String(rawEmpresa).trim().toLowerCase() === contactName
      ? (oportunidad?.companyName || oportunidad?.empresaNombre || oportunidad?.clientName || '')
      : rawEmpresa;
  const hasIvaItems = apu.modalidadIva === 'iva_general_19';
  const profitHasIva = apu.modalidadIva !== 'exento';

  const offerItems: Array<{
    id: string;
    rubroName: string;
    category: string;
    roleOrItemName?: string;
    employeeName?: string;
    quantity?: number;
    unit?: string;
    unitPrice?: number;
    chapterLabel?: string;
    partidaLabel?: string;
    description: string;
    budgetPlanned: number;
    hasIva: boolean;
  }> = [];

  const projectItems: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
    createdAt: string;
    directCosts: any[];
    indirectCosts: any[];
    invoices: any[];
  }> = [];

  const costMatrix: any[] = [];

  const partidasCosto: Array<{
    id: string;
    proyectoId: string;
    codigo: string;
    nombre: string;
    presupuestoBase: number;
    costoReal: number;
  }> = [];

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
  let costSeq = 1;

  (apu.capitulos || []).forEach((cap, capIdx) => {
    const folderId = cap.id || `ITEM-${capIdx + 1}`;
    const folderCode = cap.codigo || String(capIdx + 1).padStart(2, '0');
    projectItems.push({
      id: folderId,
      code: folderCode,
      name: cap.nombre,
      description: `Capítulo APU ${folderCode}: ${cap.nombre}`,
      createdAt: now,
      directCosts: [],
      indirectCosts: [],
      invoices: [],
    });

    partidasCosto.push({
      id: `PTO-${String(capIdx + 1).padStart(3, '0')}`,
      proyectoId,
      codigo: folderCode,
      nombre: cap.nombre,
      presupuestoBase: round2((cap.items || []).reduce((acc, it) => acc + (Number(it.valorTotal) || 0), 0)),
      costoReal: 0,
    });

    (cap.items || []).forEach((it) => {
      const insumos = it.insumos || [];
      if (insumos.length === 0) {
        offerItems.push({
          id: it.id || `OFR-${offerItems.length + 1}`,
          rubroName: 'Actividad / Suministro',
          category: 'Partida APU',
          description: `${it.codigo ? `${it.codigo} · ` : ''}${it.descripcion} (${it.cantidad} ${it.unidad})`,
          budgetPlanned: Math.round(Number(it.valorTotal) || 0),
          hasIva: hasIvaItems,
        });
      }

      insumos.forEach((ins) => {
        const qty = round2((Number(ins.rendimiento) || 0) * (Number(it.cantidad) || 1));
        const unitCost = Math.round(Number(ins.valorUnitario) || 0);
        const plannedTotal = ins.esPorcentaje ? Math.round((Number(ins.subtotal) || 0) * (Number(it.cantidad) || 1)) : Math.round(qty * unitCost);
        const isMo = ins.tipo === 'mano_obra';
        const isMaq = ins.tipo === 'maquinaria' || ins.tipo === 'equipo_herramienta';
        const isSub = ins.tipo === 'subcontrato';
        const rubroName = isMo
          ? 'Mano de Obra'
          : isMaq
          ? 'Maquinaria y Equipo'
          : isSub
          ? 'Subcontrato'
          : 'Material / Suministro';
        const roleOrItemName = isMo ? (ins.cargoNombre || ins.descripcion) : ins.descripcion;
        const employeeName = isMo ? (ins.colaboradorNombre || 'Sin asignar (Tarifa base del cargo)') : '';
        const unitLabel = ins.unidad || (isMo ? 'h' : 'und');
        const chapterLabel = `Cap. ${folderCode} · ${cap.nombre}`;
        const partidaLabel = `Partida ${it.codigo ? `${it.codigo} · ` : ''}${it.descripcion}`;

        offerItems.push({
          id: `OFR-${offerItems.length + 1}`,
          rubroName,
          category: rubroName,
          roleOrItemName,
          employeeName,
          quantity: ins.esPorcentaje ? Number(ins.porcentajeBase) || 0 : qty,
          unit: ins.esPorcentaje ? '% MO' : unitLabel,
          unitPrice: unitCost,
          chapterLabel,
          partidaLabel,
          description: `${roleOrItemName}${isMo ? ` · ${employeeName}` : ''} — ${qty} ${unitLabel} × $${unitCost.toLocaleString('es-CO')} / ${unitLabel} · ${chapterLabel}`,
          budgetPlanned: plannedTotal,
          hasIva: hasIvaItems,
        });

        if (ins.tipo === 'material') {
          const matEntry: any = {
            id: `EBOM-${String(matSeq++).padStart(3, '0')}`,
            proyectoId,
            descripcion: ins.descripcion,
            unidad: ins.unidad,
            cantidadRequerida: qty,
            valorUnitario: unitCost,
          };
          if (ins.referenciaId) matEntry.productoId = ins.referenciaId;
          listaMateriales.push(matEntry);
        }
      });
    });
  });

  const adminRounded = Math.round(Number(apu.valorAdministracion) || 0);
  const imprevRounded = Math.round(Number(apu.valorImprevistos) || 0);
  const ivaAmount = Math.round(Number(apu.valorIva) || 0);
  const targetTotalOferta = Math.round(Number(apu.valorTotalOferta) || 0);
  const sumaInsumosRounded = Math.round(offerItems.reduce((acc, i) => acc + i.budgetPlanned, 0));

  if (adminRounded > 0) {
    offerItems.push({
      id: 'OFR-AIU-ADM',
      rubroName: 'Administración AIU',
      category: 'AIU · Administración',
      description: `Administración (${apu.administracionPct}%)`,
      budgetPlanned: adminRounded,
      hasIva: hasIvaItems,
    });
  }
  if (imprevRounded > 0) {
    offerItems.push({
      id: 'OFR-AIU-IMP',
      rubroName: 'Imprevistos AIU',
      category: 'AIU · Imprevistos',
      description: `Imprevistos (${apu.imprevistosPct}%)`,
      budgetPlanned: imprevRounded,
      hasIva: hasIvaItems,
    });
  }

  const totalBudgetedCost = sumaInsumosRounded + adminRounded + imprevRounded;
  const totalBudgetedProfit =
    targetTotalOferta > 0
      ? Math.max(0, targetTotalOferta - (totalBudgetedCost + ivaAmount))
      : Math.round(Number(apu.valorUtilidad) || 0);
  const subtotal = totalBudgetedCost + totalBudgetedProfit;
  const grandTotalOffer = subtotal + ivaAmount;
  const offerBudget = {
    items: offerItems,
    totalBudgetedCost,
    totalBudgetedProfit,
    profitHasIva,
    subtotal,
    ivaAmount,
    grandTotalOffer,
  };

  const proyectoPatch = stripUndefinedDeep({
    presupuestoId: apu.id,
    propuestaId: propuesta?.id || '',
    oportunidadId: oportunidad?.id || apu.oportunidadId || '',
    terceroId,
    clientId: terceroId,
    clienteNombre,
    clientName: clienteNombre,
    responsableId,
    leaderId: responsableId,
    responsableNombre,
    leaderName: responsableNombre,
    leader: responsableNombre,
    supervisorId: responsableId,
    supervisorName: responsableNombre,
    presupuestoPlanificado: grandTotalOffer,
    presupuesto: grandTotalOffer,
    budgetPV: grandTotalOffer,
    contractAmount: grandTotalOffer,
    presupuestoCostoDirecto: Math.round(Number(apu.costoDirectoTotal) || 0),
    offerBudget,
    projectItems,
    costMatrix,
    partidasCosto: [],
    actualizadoEn: now,
  });

  return stripUndefinedDeep({
    proyectoPatch,
    offerBudget,
    projectItems,
    costMatrix,
    partidasCosto,
    listaMateriales,
  });
}

export async function sincronizarApuHaciaProyecto(
  proyectoId: string,
  oportunidad: any,
  apu: PresupuestoApu,
  propuesta?: PropuestaComercial | null
) {
  const db = getFirebaseDb();
  let oppEnriched = oportunidad ? { ...oportunidad } : {};
  const terceroId = oppEnriched.terceroId || oppEnriched.clientId || apu.terceroId;
  if (db && terceroId) {
    try {
      const terceroSnap = await getDoc(doc(db, COLECCIONES_V3.terceros, terceroId));
      if (terceroSnap.exists()) {
        const tData = terceroSnap.data() as any;
        const empresaReal = tData?.razonSocial || tData?.nombre || tData?.company || tData?.name;
        if (empresaReal) {
          oppEnriched.empresaNombre = empresaReal;
          oppEnriched.companyName = empresaReal;
        }
      }
    } catch {
      // Fallback a datos de la oportunidad
    }
  }
  const apuResolved = JSON.parse(JSON.stringify(apu)) as PresupuestoApu;
  if (db) {
    for (const cap of apuResolved.capitulos || []) {
      for (const it of cap.items || []) {
        for (const ins of it.insumos || []) {
          const colId = ins.colaboradorId || (ins as any).empleadoId;
          if (ins.tipo === 'mano_obra' && colId && !ins.colaboradorNombre) {
            try {
              const colSnap = await getDoc(doc(db, COLECCIONES_V3.colaboradores, colId));
              if (colSnap.exists()) {
                const cData = colSnap.data() as any;
                ins.colaboradorNombre = cData?.nombre || cData?.name || '';
              }
            } catch {
              // Silencioso
            }
          }
        }
      }
    }
  }
  const payload = buildApuProjectPayload(proyectoId, oppEnriched, apuResolved, propuesta);
  if (db) {
    const [oldPartidas, oldMateriales] = await Promise.all([
      getDocs(collection(db, COLECCIONES_V3.proyectos, proyectoId, SUBCOLECCIONES_PROYECTO_V3.partidasCosto)),
      getDocs(collection(db, COLECCIONES_V3.proyectos, proyectoId, SUBCOLECCIONES_PROYECTO_V3.listaMateriales)),
    ]);
    await Promise.all([
      ...oldPartidas.docs.map((d) => deleteDoc(d.ref)),
      ...oldMateriales.docs.map((d) => deleteDoc(d.ref)),
    ]);
    await setDoc(doc(db, COLECCIONES_V3.proyectos, proyectoId), payload.proyectoPatch, { merge: true });
    await Promise.all([
      ...payload.partidasCosto.map((p) =>
        setDoc(doc(db, COLECCIONES_V3.proyectos, proyectoId, SUBCOLECCIONES_PROYECTO_V3.partidasCosto, p.id), p, { merge: true })
      ),
      ...payload.listaMateriales.map((m) =>
        setDoc(doc(db, COLECCIONES_V3.proyectos, proyectoId, SUBCOLECCIONES_PROYECTO_V3.listaMateriales, m.id), m, { merge: true })
      ),
    ]);
  }
  return payload;
}
