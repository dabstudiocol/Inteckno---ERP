import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calculator,
  FileCheck2,
  FileText,
  Folder,
  FolderCheck,
  FolderClock,
  FolderKanban,
  FolderX,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  Rocket,
  Search,
  Trash2,
} from 'lucide-react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { INTECKNO_COMPANY_INFO } from '../../core/config/intecknoCompanyInfo';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { ApuPartidaCard } from './components/ApuPartidaCard';
import {
  COLECCIONES_V3,
  SUBCOLECCIONES_PROYECTO_V3,
  toReadableSeqId,
  type CatalogoMaquinariaItem,
  type CatalogoSubcontratoItem,
} from '../../core/services/spanishSchemaV3';
import {
  aprobarPropuestaAContrato,
  calcularCostoHoraColaborador,
  calcularPresupuestoApu,
  desplegarProyectoDesdeContrato,
  generarPropuestaDesdeApu,
  sincronizarApuHaciaProyecto,
  type CapituloApu,
  type ContratoComercial,
  type ModalidadIvaApu,
  type PresupuestoApu,
  type PropuestaComercial,
} from '../../core/services/apuEngine';
import { useErp } from '../../core/storage/erpStore';

type SubTab = 'pipeline' | 'apu' | 'propuestas' | 'contratos';

const formatCOP = (v: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(v) || 0);

export const ComercialApuSuite: React.FC = () => {
  const { partners, employees, products, jobPositions, projects, currentUser, navigateWithContext, notify, updateProject } = useErp();
  const [subTab, setSubTab] = useState<SubTab>('pipeline');
  const [oportunidades, setOportunidades] = useState<any[]>([]);
  const [presupuestos, setPresupuestos] = useState<PresupuestoApu[]>([]);
  const [propuestas, setPropuestas] = useState<PropuestaComercial[]>([]);
  const [contratos, setContratos] = useState<ContratoComercial[]>([]);

  const [selectedOppId, setSelectedOppId] = useState<string>('');
  const [selectedApuId, setSelectedApuId] = useState<string>('');
  const [selectedPropId, setSelectedPropId] = useState<string>('');
  const [deleteTargetProp, setDeleteTargetProp] = useState<PropuestaComercial | null>(null);
  const [deleteTargetContrato, setDeleteTargetContrato] = useState<ContratoComercial | null>(null);
  const [deleteTargetApu, setDeleteTargetApu] = useState<PresupuestoApu | null>(null);
  const [deleteTargetCapIdx, setDeleteTargetCapIdx] = useState<number | null>(null);
  const [deleteTargetItem, setDeleteTargetItem] = useState<{ cIdx: number; iIdx: number; label: string } | null>(null);
  const [selectedCargoByItem, setSelectedCargoByItem] = useState<Record<string, string>>({});
  const [pipelineFilter, setPipelineFilter] = useState<'todas' | 'gestion' | 'adjudicadas' | 'perdidas'>('todas');
  const [contratosFilter, setContratosFilter] = useState<'todas' | 'en_ejecucion' | 'por_desplegar' | 'finalizados' | 'proyecto_eliminado'>('todas');
  const [contratosSearch, setContratosSearch] = useState('');
  const [catalogoMaquinaria, setCatalogoMaquinaria] = useState<CatalogoMaquinariaItem[]>([]);
  const [catalogoSubcontratos, setCatalogoSubcontratos] = useState<CatalogoSubcontratoItem[]>([]);
  const [freeMaqByItem, setFreeMaqByItem] = useState<Record<string, { nombre: string; unidad: string; valorUnitario: number; esPorcentaje: boolean; porcentajeBase: number }>>({});
  const [freeMatByItem, setFreeMatByItem] = useState<Record<string, { nombre: string; unidad: string; cantidad: number; valorUnitario: number }>>({});
  const [freeSubByItem, setFreeSubByItem] = useState<Record<string, { nombre: string; unidad: string; valorUnitario: number }>>({});
  const [newSupuestoByItem, setNewSupuestoByItem] = useState<Record<string, string>>({});

  const safeLower = (v: unknown) => String(v ?? '').trim().toLowerCase();
  const getColaboradoresPorCargo = (cargo: any) => {
    if (!cargo) return [];
    const cargoTitle = safeLower(cargo.title || cargo.nombre);
    return employees.filter((e: any) => {
      if (e.status === 'Inactivo' || e.activo === false) return false;
      const empCargo = safeLower(e.cargoNombre || e.cargo || e.position || e.role);
      return (e.cargoId && e.cargoId === cargo.id) || (cargoTitle && empCargo === cargoTitle);
    });
  };

  // Form nueva oportunidad
  const [newOppTitulo, setNewOppTitulo] = useState('');
  const [newOppTerceroId, setNewOppTerceroId] = useState('');
  const [newOppResponsableId, setNewOppResponsableId] = useState(currentUser?.employeeId || 'COL-1034986228');
  const [newOppValor, setNewOppValor] = useState<number>(0);

  const [monedasCatalogo, setMonedasCatalogo] = useState<Array<{ codigo: string; nombre: string; simbolo: string; activa: boolean }>>([
    { codigo: 'COP', nombre: 'Peso Colombiano', simbolo: '$', activa: true },
    { codigo: 'USD', nombre: 'Dólar Estadounidense', simbolo: 'US$', activa: true },
  ]);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    const unsubs = [
      onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'catalogos'), (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.monedas)) {
          setMonedasCatalogo(snap.data()!.monedas);
        }
      }),
      onSnapshot(collection(db, COLECCIONES_V3.oportunidades), (snap) => {
        setOportunidades(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, COLECCIONES_V3.presupuestosApu), (snap) => {
        setPresupuestos(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      }),
      onSnapshot(collection(db, COLECCIONES_V3.propuestasComerciales), (snap) => {
        setPropuestas(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      }),
      onSnapshot(collection(db, COLECCIONES_V3.contratos), (snap) => {
        setContratos(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      }),
      onSnapshot(collection(db, COLECCIONES_V3.catalogoMaquinaria), (snap) => {
        setCatalogoMaquinaria(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      }),
      onSnapshot(collection(db, COLECCIONES_V3.catalogoSubcontratos), (snap) => {
        setCatalogoSubcontratos(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const activeApu = useMemo(
    () => presupuestos.find((p) => p.id === selectedApuId) || presupuestos[0] || null,
    [presupuestos, selectedApuId]
  );

  const activeProp = useMemo(
    () => propuestas.find((p) => p.id === selectedPropId) || propuestas[0] || null,
    [propuestas, selectedPropId]
  );

  const handleCreateOportunidad = async (e: React.FormEvent) => {
    e.preventDefault();
    const db = getFirebaseDb();
    if (!db || !newOppTitulo.trim() || !newOppTerceroId) return;
    const id = toReadableSeqId('OPP', new Date().getFullYear(), oportunidades.length + 1);
    const now = new Date().toISOString();
    const payload = {
      id,
      codigo: id,
      titulo: newOppTitulo.trim(),
      terceroId: newOppTerceroId,
      responsableId: newOppResponsableId || currentUser?.employeeId || 'COL-1034986228',
      lineaNegocio: 'ingenieria_stc',
      etapa: 'prospeccion',
      probabilidad: 20,
      valorEstimadoCOP: Number(newOppValor) || 0,
      fechaCierreEstimada: now.slice(0, 10),
      notasSeguimiento: [],
      creadoEn: now,
      actualizadoEn: now,
    };
    await setDoc(doc(db, COLECCIONES_V3.oportunidades, id), payload);
    setNewOppTitulo('');
    setNewOppValor(0);
    setSelectedOppId(id);
    notify?.('success', 'Oportunidad Creada', `Oportunidad ${id} registrada en ${COLECCIONES_V3.oportunidades}.`);
  };

  const handleCreateApuForOpp = async (opp: any) => {
    const db = getFirebaseDb();
    if (!db) return;
    const id = toReadableSeqId('APU', new Date().getFullYear(), presupuestos.length + 1);
    const now = new Date().toISOString();
    const calc = calcularPresupuestoApu({
      capitulos: [
        {
          id: 'CAP-1',
          codigo: '01',
          nombre: 'Suministros y Mano de Obra Técnica',
          items: [
            {
              id: 'IT-1',
              codigo: '1.1',
              descripcion: opp.titulo || 'Servicio de Ingeniería STC',
              unidad: 'gl',
              cantidad: 1,
              valorUnitario: 0,
              valorTotal: 0,
              insumos: [],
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
    const apuDoc: PresupuestoApu = {
      id,
      codigo: id,
      oportunidadId: opp.id,
      terceroId: opp.terceroId || '',
      responsableId: opp.responsableId || currentUser?.employeeId || 'COL-1034986228',
      titulo: opp.titulo || 'Presupuesto APU',
      moneda: 'COP',
      trmAplicada: 4200,
      estado: 'borrador',
      ...calc,
      administracionPct: 10,
      imprevistosPct: 5,
      utilidadPct: 10,
      modalidadIva: 'sobre_utilidad_aiu',
      creadoEn: now,
      actualizadoEn: now,
    };
    await setDoc(doc(db, COLECCIONES_V3.presupuestosApu, id), apuDoc);
    await setDoc(doc(db, COLECCIONES_V3.oportunidades, opp.id), { presupuestoActivoId: id, etapa: 'levantamiento_tecnico', actualizadoEn: now }, { merge: true });
    setSelectedApuId(id);
    setSubTab('apu');
  };

  const handleUpdateApu = async (
    nextCapitulos: CapituloApu[],
    adminPct: number,
    impPct: number,
    utilPct: number,
    modalidadIva: ModalidadIvaApu
  ) => {
    if (!activeApu) return;
    const db = getFirebaseDb();
    if (!db) return;
    const calc = calcularPresupuestoApu({
      capitulos: nextCapitulos,
      administracionPct: adminPct,
      imprevistosPct: impPct,
      utilidadPct: utilPct,
      modalidadIva,
      ivaPct: 19,
    });
    const updated: PresupuestoApu = {
      ...activeApu,
      ...calc,
      administracionPct: adminPct,
      imprevistosPct: impPct,
      utilidadPct: utilPct,
      modalidadIva,
      actualizadoEn: new Date().toISOString(),
    };
    await setDoc(doc(db, COLECCIONES_V3.presupuestosApu, activeApu.id), updated, { merge: true });
    if (activeApu.oportunidadId) {
      const trm = activeApu.trmAplicada > 0 ? activeApu.trmAplicada : 4200;
      const moneda = activeApu.moneda || 'COP';
      const valorUsd = moneda === 'USD' ? calc.valorTotalOferta : Math.round(calc.valorTotalOferta / trm);
      await setDoc(
        doc(db, COLECCIONES_V3.oportunidades, activeApu.oportunidadId),
        {
          moneda,
          currency: moneda,
          valorEstimado: calc.valorTotalOferta,
          valorEstimadoCOP: calc.valorTotalOferta,
          estimatedValue: calc.valorTotalOferta,
          valorEstimadoUsd: valorUsd,
          actualizadoEn: updated.actualizadoEn,
        },
        { merge: true }
      );
      const oppVinculada = oportunidades.find((o) => o.id === activeApu.oportunidadId);
      const linkedProjectId =
        oppVinculada?.awardedProjectId ||
        contratos.find((c) => c.oportunidadId === activeApu.oportunidadId && c.proyectoId)?.proyectoId ||
        projects.find((p: any) => p.oportunidadId === activeApu.oportunidadId)?.id;
      if (linkedProjectId) {
        void sincronizarApuHaciaProyecto(linkedProjectId, oppVinculada, updated).then((synced) => {
          updateProject(linkedProjectId, synced.proyectoPatch as any);
        });
      }
    }
  };

  const handleGenerarPropuesta = async () => {
    if (!activeApu) return;
    const db = getFirebaseDb();
    if (!db) return;
    const existingCount = propuestas.filter((p) => p.oportunidadId === activeApu.oportunidadId).length;
    const prop = generarPropuestaDesdeApu(activeApu, existingCount + 1);
    await setDoc(doc(db, COLECCIONES_V3.propuestasComerciales, prop.id), prop);
    if (activeApu.oportunidadId) {
      await setDoc(
        doc(db, COLECCIONES_V3.oportunidades, activeApu.oportunidadId),
        { propuestaActivaId: prop.id, etapa: 'cotizacion_apu', actualizadoEn: new Date().toISOString() },
        { merge: true }
      );
    }
    setSelectedPropId(prop.id);
    setSubTab('propuestas');
    if (activeApu.oportunidadId) {
      const oppVinculada = oportunidades.find((o) => o.id === activeApu.oportunidadId);
      const linkedProjectId =
        oppVinculada?.awardedProjectId ||
        contratos.find((c) => c.oportunidadId === activeApu.oportunidadId && c.proyectoId)?.proyectoId ||
        projects.find((p: any) => p.oportunidadId === activeApu.oportunidadId)?.id;
      if (linkedProjectId) {
        void sincronizarApuHaciaProyecto(linkedProjectId, oppVinculada, activeApu, prop).then((synced) => {
          updateProject(linkedProjectId, synced.proyectoPatch as any);
        });
      }
    }
    notify?.('success', 'Propuesta Generada', `Propuesta ${prop.codigo} creada desde ${activeApu.codigo}.`);
  };

  const handleAprobarPropuesta = async (prop: PropuestaComercial) => {
    const db = getFirebaseDb();
    if (!db) return;
    if (prop.oportunidadId && contratos.some((c) => c.oportunidadId === prop.oportunidadId)) {
      notify?.('warning', 'Contrato ya existente', 'Esta oportunidad ya tiene una propuesta aprobada y un contrato activo.');
      return;
    }
    const now = new Date().toISOString();
    const contrato = aprobarPropuestaAContrato(prop, currentUser?.employeeId || 'COL-1034986228', contratos.length + 1);
    const prevApproved = propuestas.filter((p) => p.oportunidadId === prop.oportunidadId && p.id !== prop.id && p.estado === 'aprobada');
    await Promise.all([
      setDoc(doc(db, COLECCIONES_V3.propuestasComerciales, prop.id), { estado: 'aprobada', fechaAprobacion: now, actualizadoEn: now }, { merge: true }),
      ...prevApproved.map((oldP) =>
        setDoc(doc(db, COLECCIONES_V3.propuestasComerciales, oldP.id), { estado: 'reemplazada', actualizadoEn: now }, { merge: true })
      ),
      setDoc(doc(db, COLECCIONES_V3.contratos, contrato.id), contrato),
    ]);
    if (prop.oportunidadId) {
      await setDoc(
        doc(db, COLECCIONES_V3.oportunidades, prop.oportunidadId),
        { etapa: 'ganada', probabilidad: 100, contratoId: contrato.id, actualizadoEn: now },
        { merge: true }
      );
    }
    setSubTab('contratos');
    notify?.('success', 'Contrato Generado', `Propuesta aprobada. Contrato ${contrato.codigo} creado.`);
  };

  const handleDesplegarProyecto = async (contrato: ContratoComercial) => {
    if (contrato.proyectoId) return;
    const db = getFirebaseDb();
    if (!db) return;
    const apu = presupuestos.find((p) => p.id === contrato.presupuestoId);
    if (!apu) return;
    const opp = oportunidades.find((o) => o.id === contrato.oportunidadId) as any;
    const { proyecto, partidasCosto, listaMateriales } = desplegarProyectoDesdeContrato(
      contrato,
      apu,
      contratos.length + 1,
      {
        clienteNombre: getTerceroNombre(contrato.terceroId),
        responsableNombre: getColabNombre(contrato.responsableId),
        moneda: apu.moneda,
        fechaFinEstimada: opp?.fechaCierreEstimada || undefined,
      }
    );
    const cleanProyecto = JSON.parse(JSON.stringify(proyecto));
    await setDoc(doc(db, COLECCIONES_V3.proyectos, proyecto.id), cleanProyecto);
    await Promise.all([
      ...partidasCosto.map((p) => setDoc(doc(db, COLECCIONES_V3.proyectos, proyecto.id, SUBCOLECCIONES_PROYECTO_V3.partidasCosto, p.id), p)),
      ...listaMateriales.map((m) => setDoc(doc(db, COLECCIONES_V3.proyectos, proyecto.id, SUBCOLECCIONES_PROYECTO_V3.listaMateriales, m.id), m)),
      setDoc(doc(db, COLECCIONES_V3.contratos, contrato.id), { proyectoId: proyecto.id, estado: 'en_ejecucion', actualizadoEn: new Date().toISOString() }, { merge: true }),
    ]);
    if (contrato.oportunidadId) {
      await setDoc(doc(db, COLECCIONES_V3.oportunidades, contrato.oportunidadId), { proyectoId: proyecto.id, actualizadoEn: new Date().toISOString() }, { merge: true });
    }
    notify?.('success', 'Proyecto Desplegado', `Proyecto ${proyecto.id} creado con ${partidasCosto.length} partidas y ${listaMateriales.length} materiales.`);
  };

  const handlePrintProposal = (prop: PropuestaComercial) => {
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) return;
    const cliente = partners.find((p) => p.id === prop.terceroId) as any;
    const clienteNombre = getTerceroNombre(prop.terceroId);
    const clienteNit = cliente?.nit || cliente?.taxId || '—';
    const clienteContacto = cliente?.contactoPrincipal || cliente?.name || '—';
    const cd = prop.resumenEconomico.costoDirectoTotal || 0;
    const adminVal = Math.round(cd * ((prop.resumenEconomico.administracionPct || 0) / 100));
    const impVal = Math.round(cd * ((prop.resumenEconomico.imprevistosPct || 0) / 100));
    const utilVal = Math.round(cd * ((prop.resumenEconomico.utilidadPct || 0) / 100));
    const fecha = (prop.creadoEn || new Date().toISOString()).split('T')[0];

    const rowsHtml = (prop.resumenEconomico.capitulosSnapshot || [])
      .map(
        (cap) => `
        <tr style="background:#F1F5F9;font-weight:700;">
          <td colspan="6" style="padding:7px 8px;border:1px solid #cbd5e1;color:#0F172A;">${cap.codigo}. ${cap.nombre}</td>
        </tr>
        ${cap.items
          .map(
            (it) => `
          <tr>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;font-family:monospace;font-weight:700;">${it.codigo}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;font-weight:600;">${it.descripcion}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${it.unidad}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;">${it.cantidad}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(it.valorUnitario)}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;font-weight:700;">${formatCOP(it.valorTotal)}</td>
          </tr>
          ${(it.insumos || [])
            .map(
              (ins) => `
            <tr style="color:#475569;font-size:11px;">
              <td style="padding:4px 8px;border:1px solid #e2e8f0;"></td>
              <td style="padding:4px 8px 4px 22px;border:1px solid #e2e8f0;">${
                ins.tipo === 'mano_obra'
                  ? `Mano de Obra · ${ins.cargoNombre || ins.descripcion}${ins.colaboradorNombre ? ` (${ins.colaboradorNombre})` : ''}`
                  : `Material · ${ins.descripcion}`
              }</td>
              <td style="padding:4px 8px;border:1px solid #e2e8f0;text-align:center;">${ins.unidad}</td>
              <td style="padding:4px 8px;border:1px solid #e2e8f0;text-align:right;">${ins.rendimiento}</td>
              <td style="padding:4px 8px;border:1px solid #e2e8f0;text-align:right;">${formatCOP(ins.valorUnitario)}</td>
              <td style="padding:4px 8px;border:1px solid #e2e8f0;text-align:right;">${formatCOP(ins.subtotal)}</td>
            </tr>`
            )
            .join('')}`
          )
          .join('')}`
      )
      .join('');

    win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${prop.codigo} - ${clienteNombre}</title>
  <style>
    @page { size: letter; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #111827; margin: 0; padding: 20px; background: #fff; font-size: 12px; }
    .no-print { display: flex; justify-content: flex-end; margin-bottom: 16px; }
    .btn-print { background: #00668F; color: #fff; border: none; border-radius: 8px; padding: 8px 16px; font-weight: 700; cursor: pointer; font-size: 12px; }
    @media print { .no-print { display: none !important; } body { padding: 0; } }
    table { width: 100%; border-collapse: collapse; }
    th { background: #16324F; color: #fff; padding: 7px 8px; text-align: left; font-size: 11px; border: 1px solid #16324F; }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn-print" onclick="window.print()">Imprimir / Guardar PDF</button>
  </div>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;">
    <div>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
        <img src="${window.location.origin}/inteckno-logo-oc.png" alt="INTECKNO" style="height:56px;width:auto;object-fit:contain;" />
      </div>
      <div style="font-size:11px;line-height:1.45;color:#1e293b;">
        <div>NIT : ${INTECKNO_COMPANY_INFO.nit}</div>
        <div>${INTECKNO_COMPANY_INFO.address}</div>
        <div>${INTECKNO_COMPANY_INFO.city}</div>
        <div>Tel : ${INTECKNO_COMPANY_INFO.phone}</div>
      </div>
    </div>
    <div style="width:270px;">
      <div style="text-align:center;color:#B48A1E;font-weight:800;font-size:14px;margin-bottom:6px;">PROPUESTA COMERCIAL</div>
      <table>
        <tr><th style="width:45%;">Fecha</th><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">${fecha}</td></tr>
        <tr><th>N° Propuesta</th><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;font-weight:700;">${prop.codigo} (${prop.etiquetaVersion})</td></tr>
        <tr><th>Validez</th><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">30 días calendario</td></tr>
        <tr><th>Moneda</th><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">${(prop as any).moneda || 'COP'}</td></tr>
      </table>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:14px;margin-bottom:14px;">
    <table>
      <tr><th colspan="2" style="text-align:center;">Cliente</th></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;width:30%;">Nombre</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${clienteNombre}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">NIT</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${clienteNit}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">Contacto</td><td style="padding:5px 8px;border:1px solid #cbd5e1;">${clienteContacto}</td></tr>
    </table>
    <table>
      <tr><th>Alcance Técnico</th></tr>
      <tr><td style="padding:7px 8px;border:1px solid #cbd5e1;">${prop.alcanceTecnico || '—'}</td></tr>
    </table>
  </div>
  <table style="margin-bottom:14px;">
    <thead>
      <tr>
        <th style="width:10%;">Ítem</th>
        <th>Descripción</th>
        <th style="width:10%;text-align:center;">Unidad</th>
        <th style="width:10%;text-align:right;">Cant.</th>
        <th style="width:16%;text-align:right;">Vr. Unitario</th>
        <th style="width:16%;text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:14px;">
    <table>
      <tr><th>CONDICIONES COMERCIALES Y VALIDEZ</th></tr>
      <tr><td style="padding:8px;border:1px solid #cbd5e1;vertical-align:top;">Propuesta válida por 30 días calendario. Sujeta a disponibilidad técnica y orden de compra / contrato formal.</td></tr>
    </table>
    <table>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">SUBTOTAL COSTO DIRECTO</td><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(cd)}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">ADMINISTRACIÓN (${prop.resumenEconomico.administracionPct}%)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(adminVal)}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">IMPREVISTOS (${prop.resumenEconomico.imprevistosPct}%)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(impVal)}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">UTILIDAD (${prop.resumenEconomico.utilidadPct}%)</td><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(utilVal)}</td></tr>
      <tr><td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;">IVA</td><td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:right;">${formatCOP(prop.resumenEconomico.valorIva)}</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;font-weight:900;font-size:13px;">TOTAL OFERTA</td><td style="padding:6px 8px;border:1px solid #cbd5e1;text-align:right;font-weight:900;font-size:13px;">${formatCOP(prop.resumenEconomico.valorTotalOferta)}</td></tr>
    </table>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:38px;font-size:11px;color:#475569;">
    <div style="border-top:1px solid #94a3b8;padding-top:6px;">Elaborado por ${INTECKNO_COMPANY_INFO.shortName}</div>
    <div style="border-top:1px solid #94a3b8;padding-top:6px;text-align:right;">Aprobado por ${clienteNombre}</div>
  </div>
</body>
</html>`);
    win.document.close();
  };

  const getTerceroNombre = (id: string) => partners.find((p) => p.id === id)?.name || id || 'Sin cliente';
  const getColabNombre = (id: string) => employees.find((e) => e.id === id)?.name || id || 'Sin asignar';

  return (
    <div className="space-y-5 font-sans text-[#F3F4F6]">
      {/* Navegación de las 4 vistas conectadas */}
      <div className="flex flex-wrap items-center gap-2 bg-[#181A1F] p-2 rounded-2xl">
        {[
          { id: 'pipeline' as SubTab, label: '1. Pipeline CRM B2B', icon: Briefcase, count: oportunidades.length },
          { id: 'apu' as SubTab, label: '2. Presupuestos APU / AIU', icon: Calculator, count: presupuestos.length },
          { id: 'propuestas' as SubTab, label: '3. Propuestas Versionadas', icon: FileText, count: propuestas.length },
          { id: 'contratos' as SubTab, label: '4. Contratos & Proyectos', icon: FileCheck2, count: contratos.length },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                active ? 'bg-[#0284C7] text-[#FFFFFF]' : 'bg-[#21252B] text-[#D1D5DB] hover:bg-[#282C34]'
              }`}
            >
              <Icon size={14} />
              <span>{t.label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/25">{t.count}</span>
            </button>
          );
        })}
      </div>

      {/* 1. PIPELINE CRM B2B */}
      {subTab === 'pipeline' && (() => {
        const isAdjudicada = (st: string) => ['ganada', 'won', 'awarded', 'adjudicada'].includes(st);
        const isPerdida = (st: string) => ['perdida', 'lost'].includes(st);
        const counts = {
          todas: oportunidades.length,
          gestion: oportunidades.filter((o) => {
            const st = String(o.etapa || o.stage || '').toLowerCase();
            return !isAdjudicada(st) && !isPerdida(st);
          }).length,
          adjudicadas: oportunidades.filter((o) => isAdjudicada(String(o.etapa || o.stage || '').toLowerCase())).length,
          perdidas: oportunidades.filter((o) => isPerdida(String(o.etapa || o.stage || '').toLowerCase())).length,
        };
        const filteredOpps = oportunidades.filter((o) => {
          const st = String(o.etapa || o.stage || '').toLowerCase();
          if (pipelineFilter === 'adjudicadas') return isAdjudicada(st);
          if (pipelineFilter === 'perdidas') return isPerdida(st);
          if (pipelineFilter === 'gestion') return !isAdjudicada(st) && !isPerdida(st);
          return true;
        });
        return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'todas' as const, label: `Todas (${counts.todas})`, icon: Folder },
              { id: 'gestion' as const, label: `En Gestión (${counts.gestion})`, icon: FolderClock },
              { id: 'adjudicadas' as const, label: `Adjudicadas (${counts.adjudicadas})`, icon: FolderCheck },
              { id: 'perdidas' as const, label: `Perdidas (${counts.perdidas})`, icon: FolderX },
            ].map((f) => {
              const Icon = f.icon;
              const active = pipelineFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPipelineFilter(f.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] hover:bg-[#323846] text-slate-300'
                  }`}
                >
                  <Icon size={13} />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredOpps.map((opp) => {
              const oppTitleNorm = String(opp.title || opp.titulo || opp.nombre || '').trim().toLowerCase();
              const apuVinculado = presupuestos.find(
                (p) =>
                  p.id === opp.presupuestoActivoId ||
                  p.id === opp.apuId ||
                  p.oportunidadId === opp.id ||
                  ((p as any).oportunidadCodigo && ((p as any).oportunidadCodigo === opp.code || (p as any).oportunidadCodigo === opp.codigo)) ||
                  (oppTitleNorm && String((p as any).proyectoNombre || p.titulo || '').trim().toLowerCase() === oppTitleNorm)
              );
              const oppValorReal =
                (apuVinculado && Number(apuVinculado.valorTotalOferta) > 0)
                  ? Math.round(apuVinculado.valorTotalOferta)
                  : Math.round(Number(opp.valorEstimadoCOP || opp.valorEstimado || opp.estimatedValue || 0));
              return (
              <div key={opp.id} className="bg-[#21252B] p-4 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-[#93C5FD]">{opp.codigo || opp.id}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#282C34] text-[#F97316] font-semibold">
                    {(() => {
                      const st = String(opp.etapa || opp.stage || '').toLowerCase();
                      if (st === 'cotizacion_apu' || st === 'economic_offer') return 'Oferta Económica';
                      if (st === 'levantamiento_tecnico' || st === 'technical_offer') return 'Oferta Técnica';
                      if (isAdjudicada(st)) return 'Adjudicada';
                      if (isPerdida(st)) return 'Perdida';
                      if (st === 'negociacion' || st === 'client_review') return 'Revisión Cliente';
                      return 'Prospección';
                    })()}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#FFFFFF]">{opp.titulo}</div>
                <div className="text-xs text-[#D1D5DB]">{getTerceroNombre(opp.terceroId)}</div>
                <div className="text-xs text-[#9CA3AF]">
                  Responsable: {(opp as any).responsableNombre || (opp as any).assignedOwnerName || getColabNombre(opp.responsableId || (opp as any).assignedOwnerId)}
                </div>
                <div className="text-sm font-bold text-[#FFFFFF]">{formatCOP(oppValorReal)}</div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => (apuVinculado ? (setSelectedApuId(apuVinculado.id), setSubTab('apu')) : handleCreateApuForOpp(opp))}
                    className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-[#FFFFFF] text-[11px] font-semibold cursor-pointer"
                  >
                    {apuVinculado ? 'Abrir Presupuesto APU' : 'Crear Presupuesto APU'}
                  </button>
                  {opp.propuestaActivaId && (
                    <button
                      type="button"
                      onClick={() => { setSelectedPropId(opp.propuestaActivaId); setSubTab('propuestas'); }}
                      className="px-3 py-1.5 rounded-lg bg-[#282C34] text-[#F3F4F6] text-[11px] font-semibold cursor-pointer"
                    >
                      Ver Propuesta
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>
        );
      })()}

      {/* 2. CONSTRUCTOR DE PRESUPUESTOS APU / AIU */}
      {subTab === 'apu' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start">
          <div className="min-w-0 bg-[#161920] p-4 rounded-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#FFFFFF]">
                {activeApu ? `${activeApu.codigo} — ${activeApu.titulo}` : 'Selecciona o crea un presupuesto desde Pipeline'}
              </h3>
              {activeApu && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeApu.oportunidadId && !oportunidades.some((o) => o.id === activeApu.oportunidadId) && (
                    <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-medium">
                      Oportunidad eliminada
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                      const nextNum = String(nextCaps.length + 1).padStart(2, '0');
                      nextCaps.push({
                        id: `CAP-${Date.now()}`,
                        codigo: nextNum,
                        nombre: 'Nuevo Capítulo',
                        items: [],
                      });
                      void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                    }}
                    className="bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Agregar Capítulo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetApu(activeApu)}
                    className="bg-[#323846] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Eliminar APU</span>
                  </button>
                </div>
              )}
            </div>
            {!activeApu && oportunidades.length > 0 && (
              <div className="bg-[#1E222B] p-4 rounded-2xl flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[220px]">
                  <CreatableSelect
                    value={selectedOppId}
                    onChange={(val) => setSelectedOppId(val)}
                    options={oportunidades.map((o) => ({ id: o.id, name: `${o.codigo || o.id} — ${o.titulo || o.title}` }))}
                    placeholder="Seleccionar oportunidad para crear APU..."
                    inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                  />
                </div>
                <button
                  type="button"
                  disabled={!selectedOppId}
                  onClick={() => {
                    const opp = oportunidades.find((o) => o.id === selectedOppId);
                    if (opp) void handleCreateApuForOpp(opp);
                  }}
                  className="px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-40 text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  + Crear Presupuesto APU
                </button>
              </div>
            )}
            {activeApu && activeApu.capitulos.map((cap, cIdx) => (
              <div key={cap.id} className="bg-[#181A1F] p-3.5 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-xs font-bold text-[#93C5FD] shrink-0">{cap.codigo}.</span>
                    <input
                      type="text"
                      value={cap.nombre}
                      onChange={(e) => {
                        const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                        nextCaps[cIdx].nombre = e.target.value;
                        void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                      }}
                      className="flex-1 min-w-0 bg-[#323846] hover:bg-[#3A4152] text-white text-xs font-semibold px-3 py-1.5 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                        const itemNum = `${cIdx + 1}.${nextCaps[cIdx].items.length + 1}`;
                        nextCaps[cIdx].items.push({
                          id: `IT-${Date.now()}`,
                          codigo: itemNum,
                          descripcion: 'Nueva Partida / Actividad',
                          unidad: 'und',
                          cantidad: 1,
                          valorUnitario: 0,
                          valorTotal: 0,
                          insumos: [],
                        });
                        void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                      }}
                      className="bg-[#262B38] hover:bg-[#323846] text-sky-400 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>Agregar Partida</span>
                    </button>
                    {activeApu.capitulos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDeleteTargetCapIdx(cIdx)}
                        className="p-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 cursor-pointer"
                        title="Eliminar capítulo"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
                {cap.items.map((it, iIdx) => (
                  <div key={it.id} className="bg-[#21252B] p-3 rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#FFFFFF]">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-[#93C5FD] shrink-0">{it.codigo}</span>
                        <input
                          type="text"
                          value={it.descripcion}
                          onChange={(e) => {
                            const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                            nextCaps[cIdx].items[iIdx].descripcion = e.target.value;
                            void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                          }}
                          className="flex-1 min-w-0 bg-[#323846] hover:bg-[#3A4152] text-white text-xs px-2.5 py-1.5 rounded-xl focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={it.cantidad || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                            nextCaps[cIdx].items[iIdx].cantidad = Number(e.target.value) || 0;
                            void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                          }}
                          className="w-20 bg-[#323846] text-white text-right text-xs px-2 py-1.5 rounded-xl focus:outline-none"
                          title="Cantidad"
                        />
                        <div className="w-40">
                          <CreatableSelect
                            value={it.unidad || 'und'}
                            onChange={(val) => {
                              const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                              nextCaps[cIdx].items[iIdx].unidad = val || 'und';
                              void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                            }}
                            options={[
                              { id: 'gl', name: 'Global (gl)' },
                              { id: 'und', name: 'Unidad (und)' },
                              { id: 'm', name: 'Metro lineal (m)' },
                              { id: 'm2', name: 'Metro cuadrado (m²)' },
                              { id: 'kg', name: 'Kilogramo (kg)' },
                              { id: 'h', name: 'Hora (h)' },
                            ]}
                            allowCustomText={true}
                            inputClassName="bg-[#323846]"
                          />
                        </div>
                        <span className="min-w-[80px] text-right">{formatCOP(it.valorTotal)}</span>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetItem({ cIdx, iIdx, label: `${it.codigo} ${it.descripcion}` })}
                          className="p-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 cursor-pointer"
                          title="Eliminar partida"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                      <div className="min-w-0">
                        <CreatableSelect
                          value=""
                          onChange={(val) => {
                            const prod = products.find((p) => p.id === val);
                            if (!prod) return;
                            const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                            nextCaps[cIdx].items[iIdx].insumos.push({
                              tipo: 'material',
                              referenciaId: prod.id,
                              descripcion: prod.name,
                              unidad: prod.unit || 'und',
                              rendimiento: 1,
                              valorUnitario: Number((prod as any).unitCost || (prod as any).cost || 0),
                              subtotal: Number((prod as any).unitCost || (prod as any).cost || 0),
                            });
                            void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                          }}
                          options={products.slice(0, 80).map((p) => ({
                            id: p.id,
                            name: `${p.sku} — ${p.name} (${formatCOP(Number((p as any).unitCost || (p as any).cost || 0))})`,
                          }))}
                          placeholder="+ Agregar Material (productos)"
                          inputClassName="bg-[#323846]"
                        />
                      </div>
                      <div className="min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <CreatableSelect
                          value={selectedCargoByItem[it.id] || ''}
                          onChange={(val) => {
                            setSelectedCargoByItem((prev) => ({ ...prev, [it.id]: val }));
                          }}
                          options={jobPositions.map((j) => {
                            const count = getColaboradoresPorCargo(j).length;
                            return { id: j.id, name: `${j.title} (${count} ${count === 1 ? 'persona' : 'personas'})` };
                          })}
                          placeholder="+ Seleccionar Cargo"
                          inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                        />
                        {(() => {
                          const selCargoId = selectedCargoByItem[it.id] || '';
                          const selCargo = jobPositions.find((j) => j.id === selCargoId);
                          const linkedColabs = getColaboradoresPorCargo(selCargo);
                          const tarifaCargo = calcularCostoHoraColaborador(null, selCargo);
                          const personaOptions = selCargo
                            ? [
                                { id: '__BASE__', name: `Tarifa base del cargo (${formatCOP(tarifaCargo)}/h)` },
                                ...linkedColabs.map((c: any) => ({
                                  id: c.id,
                                  name: `${c.name || c.nombre} · ${formatCOP(calcularCostoHoraColaborador(c, selCargo))}/h`,
                                })),
                              ]
                            : [];
                          return (
                            <CreatableSelect
                              value=""
                              disabled={!selCargo}
                              onChange={(val) => {
                                if (!selCargo || !val) return;
                                const isBase = val === '__BASE__';
                                const colab = isBase ? null : linkedColabs.find((c: any) => c.id === val);
                                const rate = calcularCostoHoraColaborador(colab, selCargo);
                                const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                const newInsumo: any = {
                                  tipo: 'mano_obra',
                                  referenciaId: selCargo.id,
                                  cargoId: selCargo.id,
                                  cargoNombre: selCargo.title,
                                  descripcion: selCargo.title,
                                  unidad: 'h',
                                  rendimiento: 1,
                                  valorUnitario: rate,
                                  subtotal: rate,
                                };
                                if (colab) {
                                  newInsumo.colaboradorId = colab.id;
                                  newInsumo.colaboradorNombre = colab.name;
                                }
                                nextCaps[cIdx].items[iIdx].insumos.push(newInsumo);
                                setSelectedCargoByItem((prev) => ({ ...prev, [it.id]: '' }));
                                void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                              }}
                              options={personaOptions}
                              placeholder={selCargo ? 'Seleccionar Persona / Tarifa' : 'Elige un cargo primero'}
                              inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                            />
                          );
                        })()}
                      </div>
                    </div>
                    {it.insumos.map((ins, insIdx) => {
                      const insCargo = ins.tipo === 'mano_obra'
                        ? jobPositions.find((j) => j.id === (ins.cargoId || ins.referenciaId) || safeLower(j.title) === safeLower(ins.cargoNombre || ins.descripcion))
                        : null;
                      const insColabs = insCargo ? getColaboradoresPorCargo(insCargo) : [];
                      const badgeStyle =
                        ins.tipo === 'mano_obra'
                          ? 'bg-[#0284C7]/20 text-[#38BDF8]'
                          : ins.tipo === 'maquinaria' || ins.tipo === 'equipo_herramienta'
                          ? 'bg-sky-500/20 text-sky-300'
                          : ins.tipo === 'subcontrato'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-[#F97316]/20 text-[#FB923C]';
                      const badgeLabel =
                        ins.tipo === 'mano_obra'
                          ? 'Mano de Obra'
                          : ins.tipo === 'maquinaria' || ins.tipo === 'equipo_herramienta'
                          ? 'Maquinaria y Equipo'
                          : ins.tipo === 'subcontrato'
                          ? 'Subcontrato'
                          : 'Material';
                      return (
                      <div key={insIdx} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#D1D5DB] bg-[#181A1F] px-2.5 py-1.5 rounded-lg">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badgeStyle}`}>
                            {badgeLabel}
                          </span>
                          <div className="min-w-0 flex flex-col">
                            <span className="truncate font-medium text-white">
                              {ins.tipo === 'mano_obra' ? (ins.cargoNombre || ins.descripcion) : ins.descripcion}
                            </span>
                            {ins.tipo === 'mano_obra' && (
                              <span className="text-xs text-sky-300 truncate">
                                {ins.colaboradorNombre || 'Tarifa base del cargo'}
                              </span>
                            )}
                          </div>
                          {ins.tipo === 'mano_obra' && insColabs.length > 1 && (
                            <select
                              value={ins.colaboradorId || '__BASE__'}
                              onChange={(e) => {
                                const val = e.target.value;
                                const isBase = val === '__BASE__';
                                const colab = isBase ? null : insColabs.find((c: any) => c.id === val);
                                const rate = calcularCostoHoraColaborador(colab, insCargo);
                                const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                const target = nextCaps[cIdx].items[iIdx].insumos[insIdx];
                                target.valorUnitario = rate;
                                if (colab) {
                                  target.colaboradorId = colab.id;
                                  target.colaboradorNombre = colab.name;
                                } else {
                                  delete target.colaboradorId;
                                  delete target.colaboradorNombre;
                                }
                                void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                              }}
                              className="bg-[#323846] hover:bg-[#3A4152] text-white text-[11px] rounded-xl px-2 py-1 focus:outline-none shrink-0"
                              title="Cambiar persona asignada"
                            >
                              <option value="__BASE__">Tarifa base ({formatCOP(calcularCostoHoraColaborador(null, insCargo))}/h)</option>
                              {insColabs.map((c: any) => (
                                <option key={c.id} value={c.id}>
                                  {c.name || c.nombre} ({formatCOP(calcularCostoHoraColaborador(c, insCargo))}/h)
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={ins.rendimiento || ''}
                            placeholder="0"
                            onChange={(e) => {
                              const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                              nextCaps[cIdx].items[iIdx].insumos[insIdx].rendimiento = Number(e.target.value) || 0;
                              void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                            }}
                            className="w-14 px-1.5 py-0.5 rounded bg-[#323846] text-white text-right text-[11px] focus:outline-none"
                            title="Cantidad"
                          />
                          <span className="text-[#9CA3AF]">{ins.unidad} ×</span>
                          <input
                            type="number"
                            min="0"
                            value={ins.valorUnitario || ''}
                            placeholder="0"
                            onChange={(e) => {
                              const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                              nextCaps[cIdx].items[iIdx].insumos[insIdx].valorUnitario = Number(e.target.value) || 0;
                              void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                            }}
                            className="w-24 px-1.5 py-0.5 rounded bg-[#323846] text-white text-right text-[11px] focus:outline-none"
                            title="Valor Unitario"
                          />
                          <span className="font-bold text-[#FFFFFF] min-w-[75px] text-right">{formatCOP(ins.subtotal)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                              nextCaps[cIdx].items[iIdx].insumos.splice(insIdx, 1);
                              void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                            }}
                            className="text-[#9CA3AF] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      );
                    })}

                    {/* Parámetros de Rendimiento y Cuadrilla */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <input
                        type="text"
                        value={it.cuadrilla || ''}
                        placeholder="Cuadrilla (ej. 1 Sup + 2 Téc)"
                        onChange={(e) => {
                          const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                          nextCaps[cIdx].items[iIdx].cuadrilla = e.target.value;
                          void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                        }}
                        className="px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={it.jornadaHoras || ''}
                        placeholder="Jornada (h)"
                        onChange={(e) => {
                          const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                          nextCaps[cIdx].items[iIdx].jornadaHoras = Number(e.target.value) || 0;
                          void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                        }}
                        className="px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={it.rendimiento || ''}
                        placeholder="Rendimiento (ej. 17 m²/día)"
                        onChange={(e) => {
                          const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                          nextCaps[cIdx].items[iIdx].rendimiento = e.target.value;
                          void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                        }}
                        className="px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={it.consumoMO || ''}
                        placeholder="Consumo M.O."
                        onChange={(e) => {
                          const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                          nextCaps[cIdx].items[iIdx].consumoMO = e.target.value;
                          void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                        }}
                        className="px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                      />
                    </div>

                    {/* Maquinaria, Equipos y Herramienta + Subcontratos */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 pt-1">
                      {(() => {
                        const fm = freeMaqByItem[it.id] || { nombre: '', unidad: 'día', valorUnitario: 0, esPorcentaje: false, porcentajeBase: 5 };
                        return (
                          <div className="bg-[#181A1F] p-2.5 rounded-xl space-y-2">
                            <div className="text-[11px] font-semibold text-sky-300">Maquinaria, Equipos y Herramienta</div>
                            <CreatableSelect
                              value=""
                              onChange={(val) => {
                                const eq = catalogoMaquinaria.find((m) => m.id === val);
                                if (!eq) return;
                                const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                nextCaps[cIdx].items[iIdx].insumos.push({
                                  tipo: 'maquinaria',
                                  referenciaId: eq.id,
                                  descripcion: eq.nombre,
                                  unidad: eq.unidad || 'día',
                                  rendimiento: 1,
                                  valorUnitario: Number(eq.valorUnitario || 0),
                                  subtotal: Number(eq.valorUnitario || 0),
                                });
                                void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                              }}
                              options={catalogoMaquinaria.map((m) => ({ id: m.id, name: `${m.nombre} (${formatCOP(m.valorUnitario)}/${m.unidad})` }))}
                              placeholder="+ Seleccionar de catálogo maquinaria"
                              inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                            />
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={fm.nombre}
                                onChange={(e) => setFreeMaqByItem((prev) => ({ ...prev, [it.id]: { ...fm, nombre: e.target.value } }))}
                                placeholder="Escribir equipo o herramienta..."
                                className="flex-1 min-w-[120px] px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                              />
                              <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={fm.esPorcentaje}
                                  onChange={(e) => setFreeMaqByItem((prev) => ({ ...prev, [it.id]: { ...fm, esPorcentaje: e.target.checked } }))}
                                />
                                <span>% MO</span>
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={fm.esPorcentaje ? fm.porcentajeBase || '' : fm.valorUnitario || ''}
                                onChange={(e) =>
                                  setFreeMaqByItem((prev) => ({
                                    ...prev,
                                    [it.id]: fm.esPorcentaje
                                      ? { ...fm, porcentajeBase: Number(e.target.value) || 0 }
                                      : { ...fm, valorUnitario: Number(e.target.value) || 0 },
                                  }))
                                }
                                placeholder={fm.esPorcentaje ? '%' : 'Vr. Unit'}
                                className="w-20 px-2 py-1.5 bg-[#323846] text-white rounded-xl text-[11px] text-right focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!fm.nombre.trim()) return;
                                  const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                  nextCaps[cIdx].items[iIdx].insumos.push({
                                    tipo: 'maquinaria',
                                    descripcion: fm.nombre.trim(),
                                    unidad: fm.esPorcentaje ? '% MO' : fm.unidad,
                                    rendimiento: 1,
                                    valorUnitario: fm.esPorcentaje ? 0 : fm.valorUnitario,
                                    esPorcentaje: fm.esPorcentaje,
                                    porcentajeBase: fm.esPorcentaje ? fm.porcentajeBase : undefined,
                                    subtotal: 0,
                                  });
                                  setFreeMaqByItem((prev) => ({ ...prev, [it.id]: { ...fm, nombre: '' } }));
                                  void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                                }}
                                className="px-2.5 py-1.5 bg-[#0284C7] text-white rounded-xl text-[11px] font-semibold cursor-pointer"
                              >
                                Agregar
                              </button>
                              {fm.nombre.trim() && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const db = getFirebaseDb();
                                    if (!db || !fm.nombre.trim()) return;
                                    const id = `MAQ-${Date.now()}`;
                                    await setDoc(doc(db, COLECCIONES_V3.catalogoMaquinaria, id), {
                                      id,
                                      codigo: id,
                                      nombre: fm.nombre.trim(),
                                      unidad: fm.unidad || 'día',
                                      valorUnitario: fm.valorUnitario || 0,
                                      categoria: 'Maquinaria y Equipo',
                                      actualizadoEn: new Date().toISOString(),
                                    });
                                    notify?.('success', 'Catálogo actualizado', `${fm.nombre.trim()} guardado en catálogo.`);
                                  }}
                                  className="px-2 py-1.5 bg-[#262B38] hover:bg-[#323846] text-slate-300 rounded-xl text-[10px] cursor-pointer"
                                >
                                  Guardar en catálogo
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {(() => {
                        const fs = freeSubByItem[it.id] || { nombre: '', unidad: 'gl', valorUnitario: 0 };
                        return (
                          <div className="bg-[#181A1F] p-2.5 rounded-xl space-y-2">
                            <div className="text-[11px] font-semibold text-amber-300">Subcontratos</div>
                            <CreatableSelect
                              value=""
                              onChange={(val) => {
                                const sub = catalogoSubcontratos.find((s) => s.id === val);
                                if (!sub) return;
                                const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                nextCaps[cIdx].items[iIdx].insumos.push({
                                  tipo: 'subcontrato',
                                  referenciaId: sub.id,
                                  descripcion: sub.nombre,
                                  unidad: sub.unidad || 'gl',
                                  rendimiento: 1,
                                  valorUnitario: Number(sub.valorUnitario || 0),
                                  subtotal: Number(sub.valorUnitario || 0),
                                });
                                void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                              }}
                              options={catalogoSubcontratos.map((s) => ({ id: s.id, name: `${s.nombre} (${formatCOP(s.valorUnitario)}/${s.unidad})` }))}
                              placeholder="+ Seleccionar de catálogo subcontratos"
                              inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                            />
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={fs.nombre}
                                onChange={(e) => setFreeSubByItem((prev) => ({ ...prev, [it.id]: { ...fs, nombre: e.target.value } }))}
                                placeholder="Escribir subcontrato..."
                                className="flex-1 min-w-[120px] px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                              />
                              <input
                                type="number"
                                min="0"
                                value={fs.valorUnitario || ''}
                                onChange={(e) => setFreeSubByItem((prev) => ({ ...prev, [it.id]: { ...fs, valorUnitario: Number(e.target.value) || 0 } }))}
                                placeholder="Vr. Unit"
                                className="w-24 px-2 py-1.5 bg-[#323846] text-white rounded-xl text-[11px] text-right focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!fs.nombre.trim()) return;
                                  const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                  nextCaps[cIdx].items[iIdx].insumos.push({
                                    tipo: 'subcontrato',
                                    descripcion: fs.nombre.trim(),
                                    unidad: fs.unidad || 'gl',
                                    rendimiento: 1,
                                    valorUnitario: fs.valorUnitario || 0,
                                    subtotal: fs.valorUnitario || 0,
                                  });
                                  setFreeSubByItem((prev) => ({ ...prev, [it.id]: { ...fs, nombre: '' } }));
                                  void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                                }}
                                className="px-2.5 py-1.5 bg-[#F97316] text-white rounded-xl text-[11px] font-semibold cursor-pointer"
                              >
                                Agregar
                              </button>
                              {fs.nombre.trim() && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const db = getFirebaseDb();
                                    if (!db || !fs.nombre.trim()) return;
                                    const id = `SUB-${Date.now()}`;
                                    await setDoc(doc(db, COLECCIONES_V3.catalogoSubcontratos, id), {
                                      id,
                                      codigo: id,
                                      nombre: fs.nombre.trim(),
                                      unidad: fs.unidad || 'gl',
                                      valorUnitario: fs.valorUnitario || 0,
                                      categoria: 'Subcontrato',
                                      actualizadoEn: new Date().toISOString(),
                                    });
                                    notify?.('success', 'Catálogo actualizado', `${fs.nombre.trim()} guardado en catálogo.`);
                                  }}
                                  className="px-2 py-1.5 bg-[#262B38] hover:bg-[#323846] text-slate-300 rounded-xl text-[10px] cursor-pointer"
                                >
                                  Guardar en catálogo
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Pie de Partida en 2 columnas */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#1E222B] rounded-2xl p-4">
                      <div className="space-y-1 text-[11px]">
                        <div className="font-bold text-white mb-1">Resumen Costo Directo de la Partida</div>
                        <div className="flex justify-between text-slate-300"><span>Materiales</span><span>{formatCOP(it.subtotalMateriales || 0)}</span></div>
                        <div className="flex justify-between text-slate-300"><span>Maquinaria y Equipos</span><span>{formatCOP(it.subtotalMaquinaria || 0)}</span></div>
                        <div className="flex justify-between text-slate-300"><span>Mano de Obra</span><span>{formatCOP(it.subtotalManoObra || 0)}</span></div>
                        <div className="flex justify-between text-slate-300"><span>Subcontratos</span><span>{formatCOP(it.subtotalSubcontratos || 0)}</span></div>
                        <div className="flex justify-between font-bold text-[#F97316] pt-1"><span>Costo Directo Total</span><span>{formatCOP(it.valorTotal)}</span></div>
                      </div>
                      <div className="space-y-2 text-[11px]">
                        <div className="font-bold text-white">Supuestos Resumidos y Alcance Técnico</div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newSupuestoByItem[it.id] || ''}
                            onChange={(e) => setNewSupuestoByItem((prev) => ({ ...prev, [it.id]: e.target.value }))}
                            placeholder="Añadir supuesto o exclusión..."
                            className="flex-1 px-2.5 py-1.5 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-[11px] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (newSupuestoByItem[it.id] || '').trim();
                              if (!txt) return;
                              const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                              const list = nextCaps[cIdx].items[iIdx].supuestosTecnicos || [];
                              nextCaps[cIdx].items[iIdx].supuestosTecnicos = [...list, txt];
                              setNewSupuestoByItem((prev) => ({ ...prev, [it.id]: '' }));
                              void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                            }}
                            className="px-2.5 py-1.5 bg-[#0284C7] text-white rounded-xl text-[11px] font-semibold cursor-pointer"
                          >
                            Añadir
                          </button>
                        </div>
                        <ul className="space-y-1">
                          {(it.supuestosTecnicos || []).map((sup, sIdx) => (
                            <li key={sIdx} className="flex items-center justify-between gap-2 bg-[#262B38] px-2.5 py-1 rounded-lg text-slate-300">
                              <span className="truncate">{sup}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
                                  nextCaps[cIdx].items[iIdx].supuestosTecnicos = (nextCaps[cIdx].items[iIdx].supuestosTecnicos || []).filter((_, idx) => idx !== sIdx);
                                  void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
                                }}
                                className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 size={11} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Panel lateral financiero APU / AIU */}
          {activeApu && (
            <div className="bg-[#1E222B] p-4 rounded-2xl space-y-3 h-fit xl:sticky xl:top-4">
              <div className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">Resumen AIU & IVA</div>
              <div className="flex justify-between text-xs">
                <span className="text-[#D1D5DB]">Costo Directo</span>
                <span className="font-bold text-[#FFFFFF]">{formatCOP(activeApu.costoDirectoTotal)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <label className="text-[#9CA3AF] block">Admin %</label>
                  <input
                    type="number"
                    value={activeApu.administracionPct}
                    onChange={(e) => void handleUpdateApu(activeApu.capitulos, Number(e.target.value), activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181A1F] text-[#FFFFFF]"
                  />
                </div>
                <div>
                  <label className="text-[#9CA3AF] block">Imprev %</label>
                  <input
                    type="number"
                    value={activeApu.imprevistosPct}
                    onChange={(e) => void handleUpdateApu(activeApu.capitulos, activeApu.administracionPct, Number(e.target.value), activeApu.utilidadPct, activeApu.modalidadIva)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181A1F] text-[#FFFFFF]"
                  />
                </div>
                <div>
                  <label className="text-[#9CA3AF] block">Utilid %</label>
                  <input
                    type="number"
                    value={activeApu.utilidadPct}
                    onChange={(e) => void handleUpdateApu(activeApu.capitulos, activeApu.administracionPct, activeApu.imprevistosPct, Number(e.target.value), activeApu.modalidadIva)}
                    className="w-full px-2 py-1 rounded-lg bg-[#181A1F] text-[#FFFFFF]"
                  />
                </div>
              </div>
              <div className="space-y-1 text-[11px] text-[#D1D5DB] pt-1">
                <div className="flex justify-between">
                  <span>Administración ({activeApu.administracionPct}%):</span>
                  <span className="font-semibold text-white">{formatCOP(activeApu.valorAdministracion)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Imprevistos ({activeApu.imprevistosPct}%):</span>
                  <span className="font-semibold text-white">{formatCOP(activeApu.valorImprevistos)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Utilidad ({activeApu.utilidadPct}%):</span>
                  <span className="font-semibold text-white">{formatCOP(activeApu.valorUtilidad)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/10 text-xs font-semibold">
                  <span>Subtotal antes de IVA:</span>
                  <span className="text-white">
                    {formatCOP(
                      activeApu.costoDirectoTotal +
                        activeApu.valorAdministracion +
                        activeApu.valorImprevistos +
                        activeApu.valorUtilidad
                    )}
                  </span>
                </div>
              </div>
              <div>
                <label className="text-[11px] text-[#9CA3AF] block mb-1">Modalidad IVA</label>
                <CreatableSelect
                  value={activeApu.modalidadIva}
                  onChange={(val) => void handleUpdateApu(activeApu.capitulos, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, val as ModalidadIvaApu)}
                  options={[
                    { id: 'sobre_utilidad_aiu', name: 'Sobre Utilidad AIU (19%)' },
                    { id: 'iva_general_19', name: 'IVA General (19%)' },
                    { id: 'exento', name: 'Exento (0%)' },
                  ]}
                  allowCustomText={false}
                  inputClassName="bg-[#323846]"
                />
                <div className="mt-2 bg-[#262B38] rounded-xl px-3 py-2 text-[11px] text-neutral-300">
                  {activeApu.modalidadIva === 'sobre_utilidad_aiu' &&
                    `Base gravable: Utilidad (${formatCOP(activeApu.valorUtilidad)}) · Régimen especial Art. 462-1 ET.`}
                  {activeApu.modalidadIva === 'iva_general_19' &&
                    `Base gravable: Subtotal antes de IVA (${formatCOP(activeApu.costoDirectoTotal + activeApu.valorAdministracion + activeApu.valorImprevistos + activeApu.valorUtilidad)}) · Régimen estándar suministros, fabricación e ingeniería.`}
                  {activeApu.modalidadIva === 'exento' &&
                    'Operación exenta de IVA (0%) · Exportación o Zona Franca.'}
                </div>
              </div>
              <div className="flex justify-between text-xs pt-2 border-t border-white/10">
                <span className="text-[#D1D5DB]">IVA</span>
                <span className="font-bold text-[#FFFFFF]">{formatCOP(activeApu.valorIva)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold">
                <span className="text-[#F97316]">Total Oferta</span>
                <span className="text-[#FFFFFF]">{formatCOP(activeApu.valorTotalOferta)}</span>
              </div>
              <button
                type="button"
                onClick={handleGenerarPropuesta}
                className="w-full py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold cursor-pointer"
              >
                Generar Propuesta Versionada
              </button>
              {(() => {
                const oppVinculada = oportunidades.find((o) => o.id === activeApu.oportunidadId);
                const linkedProjectId =
                  oppVinculada?.awardedProjectId ||
                  contratos.find((c) => c.oportunidadId === activeApu.oportunidadId && c.proyectoId)?.proyectoId ||
                  projects.find((p: any) => p.oportunidadId === activeApu.oportunidadId)?.id;
                const projectExists = Boolean(linkedProjectId && projects.some((p) => p.id === linkedProjectId || p.code === linkedProjectId));
                if (!projectExists || !linkedProjectId) return null;
                return (
                  <div className="bg-[#262B38] text-sky-300 text-xs px-3 py-1.5 rounded-xl text-center font-medium">
                    Sincronizado automáticamente con {linkedProjectId}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* 3. PROPUESTAS VERSIONADAS */}
      {subTab === 'propuestas' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-[#21252B] p-4 rounded-2xl space-y-2">
            <div className="text-xs font-bold text-[#FFFFFF] mb-2">Versiones de Propuesta</div>
            {propuestas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPropId(p.id)}
                className={`w-full text-left p-3 rounded-xl cursor-pointer ${
                  activeProp?.id === p.id ? 'bg-[#0284C7] text-[#FFFFFF]' : 'bg-[#181A1F] text-[#D1D5DB]'
                }`}
              >
                <div className="flex justify-between items-center text-xs font-bold">
                  <span>{p.codigo}</span>
                  <div className="flex items-center gap-1.5">
                    <span>{p.etiquetaVersion}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTargetProp(p);
                      }}
                      className="p-1 rounded-lg hover:bg-rose-500/20 text-neutral-300 hover:text-rose-400 cursor-pointer"
                      title="Eliminar propuesta"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5">{formatCOP(p.resumenEconomico.valorTotalOferta)} • {p.estado}</div>
              </button>
            ))}
          </div>
          {activeProp && (
            <div className="lg:col-span-2 bg-[#21252B] p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#FFFFFF]">{activeProp.codigo} ({activeProp.etiquetaVersion})</div>
                  <div className="text-xs text-[#9CA3AF]">Cliente: {getTerceroNombre(activeProp.terceroId)}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handlePrintProposal(activeProp)}
                    className="px-3 py-1.5 rounded-xl bg-[#282C34] text-[#F3F4F6] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer size={13} />
                    <span>Imprimir / PDF</span>
                  </button>
                  {activeProp.estado !== 'aprobada' && (
                    <button
                      type="button"
                      onClick={() => void handleAprobarPropuesta(activeProp)}
                      className="px-4 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                    >
                      Aprobar Propuesta y Generar Contrato
                    </button>
                  )}
                </div>
              </div>
              <div id="printable-proposal-sheet" className="bg-[#181A1F] p-5 rounded-xl text-xs space-y-4">
                <div className="flex items-start justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <img src="/inteckno-logo-oc.png" alt="INTECKNO" className="h-14 w-auto object-contain shrink-0" />
                    <div>
                      <div className="font-black text-sm tracking-wide text-[#38BDF8]">{INTECKNO_COMPANY_INFO.legalName}</div>
                      <div className="text-[11px] text-[#9CA3AF]">NIT: {INTECKNO_COMPANY_INFO.nit} · {INTECKNO_COMPANY_INFO.address}</div>
                      <div className="text-[11px] text-[#9CA3AF]">{INTECKNO_COMPANY_INFO.phone} · {INTECKNO_COMPANY_INFO.city}</div>
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-[#9CA3AF]">
                    <div className="font-bold text-white uppercase">Propuesta Comercial</div>
                    <div>{activeProp.codigo} ({activeProp.etiquetaVersion})</div>
                    <div>Validez: 30 días calendario · Estado: {activeProp.estado}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div><span className="text-[#9CA3AF]">Cliente:</span> <span className="font-semibold text-white">{getTerceroNombre(activeProp.terceroId)}</span></div>
                  <div className="text-right"><span className="text-[#9CA3AF]">Moneda:</span> <span className="font-semibold text-white">{(activeProp as any).moneda || 'COP'}</span></div>
                </div>
                <div>
                  <div className="font-bold text-[#93C5FD] mb-1">Alcance Técnico</div>
                  <p className="text-[#D1D5DB]">{activeProp.alcanceTecnico}</p>
                </div>
                {Array.isArray(activeProp.resumenEconomico.capitulosSnapshot) && activeProp.resumenEconomico.capitulosSnapshot.length > 0 && (
                  <div className="overflow-x-auto pt-2 border-t border-white/10">
                    <table className="w-full text-[11px] text-left">
                      <thead>
                        <tr className="text-[#9CA3AF] border-b border-white/10">
                          <th className="py-1.5 pr-2">Ítem</th>
                          <th className="py-1.5 pr-2">Descripción</th>
                          <th className="py-1.5 pr-2">Unidad</th>
                          <th className="py-1.5 pr-2 text-right">Cant.</th>
                          <th className="py-1.5 pr-2 text-right">Vr. Unitario</th>
                          <th className="py-1.5 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProp.resumenEconomico.capitulosSnapshot.flatMap((cap) => [
                          <tr key={`cap-${cap.id}`} className="bg-[#262B38] font-bold text-[#38BDF8]">
                            <td colSpan={6} className="py-1.5 px-2">{cap.codigo}. {cap.nombre}</td>
                          </tr>,
                          ...cap.items.flatMap((it) => [
                            <tr key={it.id} className="border-b border-white/5 font-semibold text-white">
                              <td className="py-1.5 pr-2 font-mono">{it.codigo}</td>
                              <td className="py-1.5 pr-2">{it.descripcion}</td>
                              <td className="py-1.5 pr-2">{it.unidad}</td>
                              <td className="py-1.5 pr-2 text-right">{it.cantidad}</td>
                              <td className="py-1.5 pr-2 text-right">{formatCOP(it.valorUnitario)}</td>
                              <td className="py-1.5 text-right">{formatCOP(it.valorTotal)}</td>
                            </tr>,
                            ...(it.insumos || []).map((ins, insIdx) => (
                              <tr key={`${it.id}-ins-${insIdx}`} className="border-b border-white/5 text-[#9CA3AF] text-[10px]">
                                <td className="py-1 pr-2"></td>
                                <td className="py-1 pr-2 pl-4">
                                  {ins.tipo === 'mano_obra'
                                    ? `Mano de Obra · ${ins.cargoNombre || ins.descripcion} (${ins.colaboradorNombre || 'Tarifa base del cargo'})`
                                    : ins.tipo === 'maquinaria' || ins.tipo === 'equipo_herramienta'
                                    ? `Maquinaria y Equipo · ${ins.descripcion}`
                                    : ins.tipo === 'subcontrato'
                                    ? `Subcontrato · ${ins.descripcion}`
                                    : `Material · ${ins.descripcion}`}
                                </td>
                                <td className="py-1 pr-2">{ins.unidad}</td>
                                <td className="py-1 pr-2 text-right">{ins.esPorcentaje ? `${ins.porcentajeBase}% MO` : ins.rendimiento}</td>
                                <td className="py-1 pr-2 text-right">{ins.esPorcentaje ? '—' : `${formatCOP(ins.valorUnitario)} / ${ins.unidad}`}</td>
                                <td className="py-1 text-right">{formatCOP(ins.subtotal)}</td>
                              </tr>
                            )),
                            ...(Array.isArray(it.supuestosTecnicos) && it.supuestosTecnicos.length > 0
                              ? [
                                  <tr key={`${it.id}-sup`} className="bg-[#1E222B]/60 text-[10px] text-slate-300">
                                    <td className="py-1 pr-2"></td>
                                    <td colSpan={5} className="py-1 pr-2 pl-4">
                                      Supuestos técnicos: {it.supuestosTecnicos.join(' · ')}
                                    </td>
                                  </tr>,
                                ]
                              : []),
                          ]),
                        ])}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="flex justify-between"><span>Costo Directo</span><span>{formatCOP(activeProp.resumenEconomico.costoDirectoTotal)}</span></div>
                  <div className="flex justify-between"><span>Administración ({activeProp.resumenEconomico.administracionPct}%)</span><span>{formatCOP(Math.round(activeProp.resumenEconomico.costoDirectoTotal * (activeProp.resumenEconomico.administracionPct / 100)))}</span></div>
                  <div className="flex justify-between"><span>Imprevistos ({activeProp.resumenEconomico.imprevistosPct}%)</span><span>{formatCOP(Math.round(activeProp.resumenEconomico.costoDirectoTotal * (activeProp.resumenEconomico.imprevistosPct / 100)))}</span></div>
                  <div className="flex justify-between"><span>Utilidad ({activeProp.resumenEconomico.utilidadPct}%)</span><span>{formatCOP(Math.round(activeProp.resumenEconomico.costoDirectoTotal * (activeProp.resumenEconomico.utilidadPct / 100)))}</span></div>
                  <div className="flex justify-between"><span>IVA</span><span>{formatCOP(activeProp.resumenEconomico.valorIva)}</span></div>
                  <div className="flex justify-between pt-2 border-t border-white/10 font-bold text-sm">
                    <span>TOTAL OFERTA COMERCIAL</span>
                    <span className="text-[#FFFFFF]">{formatCOP(activeProp.resumenEconomico.valorTotalOferta)}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6 pt-6 text-[11px] text-[#9CA3AF]">
                  <div className="border-t border-white/10 pt-1">Elaborado por {INTECKNO_COMPANY_INFO.shortName}</div>
                  <div className="border-t border-white/10 pt-1 text-right">Aprobado por {getTerceroNombre(activeProp.terceroId)}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. CONTRATOS & DESPLIEGUE A PROYECTOS */}
      {subTab === 'contratos' && (() => {
        const getContratoCategoria = (c: ContratoComercial): 'en_ejecucion' | 'por_desplegar' | 'finalizados' | 'proyecto_eliminado' => {
          const st = String(c.estado || (c as any).status || '').toLowerCase().trim();
          if (st === 'proyecto_eliminado' || (c as any).proyectoEliminado === true) {
            return 'proyecto_eliminado';
          }
          const linkedPry = c.proyectoId ? projects.find((p) => p.id === c.proyectoId || p.code === c.proyectoId) : null;
          if (st === 'liquidado' || st === 'cerrado' || st === 'finalizado' || (linkedPry && ['completed', 'cerrado'].includes(String(linkedPry.status || '').toLowerCase()))) {
            return 'finalizados';
          }
          if (c.proyectoId && !linkedPry) return 'proyecto_eliminado';
          if (c.proyectoId && linkedPry) return 'en_ejecucion';
          return 'por_desplegar';
        };
        const cCounts = {
          todas: contratos.length,
          en_ejecucion: contratos.filter((c) => getContratoCategoria(c) === 'en_ejecucion').length,
          por_desplegar: contratos.filter((c) => getContratoCategoria(c) === 'por_desplegar').length,
          finalizados: contratos.filter((c) => getContratoCategoria(c) === 'finalizados').length,
          proyecto_eliminado: contratos.filter((c) => getContratoCategoria(c) === 'proyecto_eliminado').length,
        };
        const q = contratosSearch.trim().toLowerCase();
        const filteredContratos = contratos.filter((c) => {
          if (contratosFilter !== 'todas' && getContratoCategoria(c) !== contratosFilter) return false;
          if (!q) return true;
          return (
            String(c.codigo || '').toLowerCase().includes(q) ||
            String(c.objetoContractual || '').toLowerCase().includes(q) ||
            getTerceroNombre(c.terceroId).toLowerCase().includes(q)
          );
        });
        return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'todas' as const, label: `Todas (${cCounts.todas})`, icon: Folder },
                { id: 'en_ejecucion' as const, label: `En Ejecución (${cCounts.en_ejecucion})`, icon: FolderCheck },
                { id: 'por_desplegar' as const, label: `Por Desplegar (${cCounts.por_desplegar})`, icon: FolderClock },
                { id: 'finalizados' as const, label: `Finalizados (${cCounts.finalizados})`, icon: FolderCheck },
                { id: 'proyecto_eliminado' as const, label: `Proyecto Eliminado (${cCounts.proyecto_eliminado})`, icon: FolderX },
              ].map((f) => {
                const Icon = f.icon;
                const active = contratosFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setContratosFilter(f.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] hover:bg-[#323846] text-slate-300'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="relative w-full sm:w-64">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={contratosSearch}
                onChange={(e) => setContratosSearch(e.target.value)}
                placeholder="Buscar CTR, objeto o cliente..."
                className="w-full pl-8 pr-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredContratos.map((c) => {
              const cat = getContratoCategoria(c);
              const apuVinculado = presupuestos.find((p) => p.id === c.presupuestoId || p.oportunidadId === c.oportunidadId);
              const valorMostrar =
                apuVinculado && Number(apuVinculado.valorTotalOferta) > 0
                  ? Math.round(apuVinculado.valorTotalOferta)
                  : Math.round(Number(c.valorTotal || 0));
              return (
              <div key={c.id} className="bg-[#21252B] p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#93C5FD]">{c.codigo}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      cat === 'proyecto_eliminado'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-[#282C34] text-[#6EE7B7]'
                    }`}
                  >
                    {cat === 'proyecto_eliminado'
                      ? 'Proyecto eliminado'
                      : (c.estado as string) === 'en_ejecucion'
                      ? 'En ejecución'
                      : c.estado}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#FFFFFF]">{c.objetoContractual}</div>
                <div className="text-xs text-[#D1D5DB]">Cliente: {getTerceroNombre(c.terceroId)}</div>
                <div className="text-sm font-bold text-[#F97316]">{formatCOP(valorMostrar)}</div>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                {c.proyectoId && projects.some((p) => p.id === c.proyectoId || p.code === c.proyectoId) ? (
                  <button
                    type="button"
                    onClick={() => navigateWithContext?.('proyectos', 'open_project', { projectId: c.proyectoId })}
                    className="px-4 py-2 rounded-xl bg-[#0284C7] text-[#FFFFFF] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderKanban size={14} />
                    <span>Abrir Proyecto {c.proyectoId}</span>
                  </button>
                ) : c.proyectoId ? (
                  <>
                    <span className="px-2.5 py-1 rounded-xl bg-orange-500/15 text-orange-300 text-[11px] font-semibold">
                      Proyecto eliminado ({c.proyectoId})
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetContrato(c)}
                      className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-neutral-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Eliminar contrato</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDesplegarProyecto(c)}
                    className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Rocket size={14} />
                    <span>Crear y Desplegar Proyecto en Ejecución (PRY)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTargetContrato(c)}
                  className="bg-[#323846] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 rounded-xl px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  title="Eliminar contrato"
                >
                  <Trash2 size={13} />
                  <span>Eliminar</span>
                </button>
              </div>
              </div>
              );
            })}
          </div>
        </div>
        );
      })()}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetProp)}
        title="Eliminar Propuesta Comercial"
        message={`¿Seguro que deseas eliminar la propuesta ${deleteTargetProp?.codigo || ''} (${deleteTargetProp?.etiquetaVersion || ''})?`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTargetProp(null)}
        onConfirm={() => {
          const db = getFirebaseDb();
          if (db && deleteTargetProp) {
            void deleteDoc(doc(db, COLECCIONES_V3.propuestasComerciales, deleteTargetProp.id));
          }
          setDeleteTargetProp(null);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetApu)}
        title="Eliminar Presupuesto APU"
        message={`¿Seguro que deseas eliminar el presupuesto ${deleteTargetApu?.codigo || ''} y sus propuestas vinculadas?`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTargetApu(null)}
        onConfirm={() => {
          const db = getFirebaseDb();
          if (db && deleteTargetApu) {
            void deleteDoc(doc(db, COLECCIONES_V3.presupuestosApu, deleteTargetApu.id));
            propuestas
              .filter((p) => p.presupuestoId === deleteTargetApu.id)
              .forEach((p) => void deleteDoc(doc(db, COLECCIONES_V3.propuestasComerciales, p.id)));
            if (deleteTargetApu.oportunidadId) {
              void setDoc(
                doc(db, COLECCIONES_V3.oportunidades, deleteTargetApu.oportunidadId),
                { presupuestoActivoId: '', apuId: '' },
                { merge: true }
              );
            }
            setSelectedApuId('');
          }
          setDeleteTargetApu(null);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetContrato)}
        title="Eliminar Contrato"
        message={`¿Seguro que deseas eliminar el contrato ${deleteTargetContrato?.codigo || ''}?`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTargetContrato(null)}
        onConfirm={() => {
          const db = getFirebaseDb();
          if (db && deleteTargetContrato) {
            void deleteDoc(doc(db, COLECCIONES_V3.contratos, deleteTargetContrato.id));
          }
          setDeleteTargetContrato(null);
        }}
      />
      <ConfirmDeleteModal
        isOpen={deleteTargetCapIdx !== null}
        title="Eliminar Capítulo APU"
        message="¿Seguro que deseas eliminar este capítulo y todas sus partidas?"
        requireConfirmWord={true}
        onCancel={() => setDeleteTargetCapIdx(null)}
        onConfirm={() => {
          if (activeApu && deleteTargetCapIdx !== null) {
            const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
            nextCaps.splice(deleteTargetCapIdx, 1);
            void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
          }
          setDeleteTargetCapIdx(null);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetItem)}
        title="Eliminar Partida APU"
        message={`¿Seguro que deseas eliminar la partida ${deleteTargetItem?.label || ''}?`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTargetItem(null)}
        onConfirm={() => {
          if (activeApu && deleteTargetItem) {
            const nextCaps = JSON.parse(JSON.stringify(activeApu.capitulos)) as CapituloApu[];
            nextCaps[deleteTargetItem.cIdx]?.items.splice(deleteTargetItem.iIdx, 1);
            void handleUpdateApu(nextCaps, activeApu.administracionPct, activeApu.imprevistosPct, activeApu.utilidadPct, activeApu.modalidadIva);
          }
          setDeleteTargetItem(null);
        }}
      />
    </div>
  );
};
