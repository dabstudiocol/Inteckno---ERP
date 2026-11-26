import { describe, it, expect } from 'vitest';
import { buildAwardedProjectPayload } from '../src/core/storage/domains/commercialSlice';
import { recalculateProjectEvm } from '../src/core/storage/domains/projectsSlice';
import {
  calculateProjectFinancials,
  reconcileProjectAnalyticalCosts,
} from '../src/core/services/projectFinancialEngine';
import {
  calculateWbsCpm,
  computeTaskTimesheetHours,
} from '../src/core/services/wbsCpmEngine';
import type {
  Opportunity,
  Project,
  PurchaseOrder,
  TimesheetEntry,
  WBSTask,
} from '../src/types';

function makeBaseProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'proj-1',
    code: 'STC-2026-01',
    name: 'Inspección Cable Aéreo Manizales',
    clientId: 'cli-1',
    clientName: 'Cable Aéreo S.A.',
    country: 'Colombia',
    location: 'Colombia',
    category: 'Inspección END',
    serviceLine: 'Inspección END',
    status: 'en_ejecucion',
    progress: 0,
    startDate: '2026-03-01',
    endDate: '2026-04-30',
    contractAmount: 100_000_000,
    budgetPV: 60_000_000,
    actualCostAC: 0,
    committedCostPO: 0,
    earnedValueEV: 0,
    costMatrix: [],
    projectItems: [
      { id: 'item-1', code: 'ITEM 01', name: 'Inspección MRT', budgetPlanned: 0, status: 'activo' },
    ],
    billingItems: [],
    criticalSpares: [],
    inspectionEquipment: [],
    dynamicData: {},
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    ...overrides,
  } as Project;
}

describe('Fase 4 - Motor EVM, Presupuesto Fase 3, Conciliación y CPM', () => {
  it('consume costBudgetBaseline del traspaso Fase 3 con costMatrix vacío', () => {
    const opp = {
      id: 'opp-1',
      code: 'OP-2026-10',
      title: 'Teleférico La Línea',
      clientId: 'cli-1',
      clientName: 'Operador STC',
      stage: 'adjudicada',
      estimatedValue: 120_000_000,
      estimatedValueUSD: 30_000,
      costBudgetBaseline: 72_000_000,
      probability: 100,
      expectedCloseDate: '2026-03-01',
      assignedOwnerId: 'u-1',
      assignedOwnerName: 'Comercial',
      cableType: 'Monocable',
      technicalSpecs: '',
      country: 'Colombia',
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-03-01T00:00:00.000Z',
    } as unknown as Opportunity;

    const payload = buildAwardedProjectPayload({
      opp,
      existingProjectCount: 0,
      customData: {
        contractAmount: 120_000_000,
        costBudgetBaseline: 72_000_000,
      },
    });

    expect(payload.costBudgetBaseline).toBe(72_000_000);
    expect(payload.budgetPV).toBe(72_000_000);
    expect(payload.costMatrix).toEqual([]);

    const proj = makeBaseProject({
      ...payload,
      budgetPV: 10_000_000, // Even if budgetPV were lower/stale, costBudgetBaseline wins
      costBudgetBaseline: 72_000_000,
      contractAmount: 120_000_000,
    });
    const metrics = calculateProjectFinancials(proj);
    expect(metrics.plannedCostPV).toBe(72_000_000);
  });

  it('retorna cpi = null, projectedMarginPct = null y hasRegisteredCosts = false sin costos registrados', () => {
    const proj = makeBaseProject({
      contractAmount: 100_000_000,
      costBudgetBaseline: 65_000_000,
    });
    const metrics = calculateProjectFinancials(proj);
    expect(metrics.actualCostAC).toBe(0);
    expect(metrics.committedCostCOP).toBe(0);
    expect(metrics.hasRegisteredCosts).toBe(false);
    expect(metrics.cpi).toBeNull();
    expect(metrics.projectedMarginPct).toBeNull();
  });

  it('preserva hasIva === false y aplica tasa de IVA por país vía taxService', () => {
    const projCo = makeBaseProject({
      country: 'Colombia',
      budgetPV: 0,
      costMatrix: [
        {
          id: 'c-1',
          itemCode: 'ITEM 01',
          category: 'directo',
          description: 'Cable sin IVA',
          plannedTotal: 10_000_000,
          actualTotal: 10_000_000,
          hasIva: false,
          ivaAmount: 0,
        } as any,
        {
          id: 'c-2',
          itemCode: 'ITEM 01',
          category: 'directo',
          description: 'Insumo con IVA CO',
          plannedTotal: 10_000_000,
          actualTotal: 10_000_000,
          hasIva: true,
        } as any,
      ],
    });

    const metricsCo = calculateProjectFinancials(projCo);
    // Item 1 (sin IVA): 10M, Item 2 (con IVA 19%): 11.9M => 21.9M
    expect(metricsCo.plannedCostPV).toBe(21_900_000);

    const projMx = makeBaseProject({
      country: 'México',
      budgetPV: 0,
      costMatrix: [
        {
          id: 'c-3',
          itemCode: 'ITEM 01',
          category: 'directo',
          description: 'Insumo con IVA MX (16%)',
          plannedTotal: 10_000_000,
          actualTotal: 10_000_000,
          hasIva: true,
        } as any,
      ],
    });
    const metricsMx = calculateProjectFinancials(projMx);
    expect(metricsMx.plannedCostPV).toBe(11_600_000);
  });

  it('recalculateProjectEvm suma Otrosíes aprobados y no sobrescribe contractAmount con offerGrandTotal viejo', () => {
    const proj = makeBaseProject({
      contractAmount: 100_000_000,
      costBudgetBaseline: 60_000_000,
      offerBudget: {
        items: [],
        subtotal: 84_033_613,
        ivaAmount: 15_966_387,
        grandTotalOffer: 100_000_000,
      } as any,
      changeOrders: [
        {
          id: 'co-1',
          code: 'OT-01',
          title: 'Alcance adicional Pilona 8',
          description: 'Refuerzo estructural',
          amountAddedCOP: 25_000_000,
          impactDays: 5,
          status: 'aprobada',
          requestedBy: 'Ing. Obra',
          requestDate: '2026-03-10',
        },
        {
          id: 'co-2',
          code: 'OT-02',
          title: 'Pendiente aprobación',
          description: 'No debe sumar',
          amountAddedCOP: 50_000_000,
          impactDays: 0,
          status: 'en_revision',
          requestedBy: 'Ing. Obra',
          requestDate: '2026-03-12',
        },
      ],
    } as Partial<Project>);

    const updated = recalculateProjectEvm(proj);
    expect(updated.contractAmount).toBe(125_000_000);
    expect(updated.budgetPV).toBe(85_000_000);
  });

  it('reconcileProjectAnalyticalCosts es idempotente, elimina spendingNature y deja plannedTotal = 0 en timesheets', () => {
    const proj = makeBaseProject();
    const pos: PurchaseOrder[] = [
      {
        id: 'po-1',
        code: 'OC-2026-001',
        projectId: 'proj-1',
        supplierId: 'sup-1',
        supplierName: 'Proveedora',
        status: 'approved',
        currency: 'COP',
        totalAmountCOP: 5_950_000,
        items: [{ id: 'pol-1', description: 'Rodamientos SKF', quantity: 2, unitPrice: 2_500_000, totalPrice: 5_000_000, itemCode: 'ITEM 01' }],
        createdAt: '2026-03-05',
      } as any,
    ];
    const timesheets: TimesheetEntry[] = [
      {
        id: 'ts-1',
        projectId: 'proj-1',
        userId: 'u-1',
        userName: 'Técnico END',
        date: '2026-03-06',
        hours: 8,
        totalCostCOP: 250_000,
        status: 'approved',
        itemCode: 'ITEM 01',
      } as any,
    ];

    const first = reconcileProjectAnalyticalCosts(proj, {
      purchaseOrders: pos,
      timesheets,
      trm: 4000,
    });
    const second = reconcileProjectAnalyticalCosts(first, {
      purchaseOrders: pos,
      timesheets,
      trm: 4000,
    });

    const firstMatrix = first.costMatrix || [];
    const secondMatrix = second.costMatrix || [];
    expect(secondMatrix.length).toBe(firstMatrix.length);
    const tsRow = firstMatrix.find((m: any) => m.sourceType === 'timesheet');
    expect(tsRow).toBeDefined();
    expect(tsRow!.plannedTotal).toBe(0);
    expect((tsRow as any).spendingNature).toBeUndefined();
    const poRow = firstMatrix.find((m: any) => m.sourceType === 'purchase_order');
    expect(poRow).toBeDefined();
    expect((poRow as any).spendingNature).toBeUndefined();
  });

  it('wbsCpmEngine calcula ruta crítica, holguras, dependencias CC/FC, ciclos y horas reales', () => {
    const tasks: WBSTask[] = [
      {
        id: 't-1',
        projectId: 'proj-1',
        code: '1.1',
        name: 'Movilización',
        startDate: '2026-03-01',
        endDate: '2026-03-03',
        durationDays: 2,
        progressPct: 100,
        status: 'completed',
        predecessorLinks: [],
      } as any,
      {
        id: 't-2',
        projectId: 'proj-1',
        code: '1.2',
        name: 'Inspección Cable (Crítica)',
        startDate: '2026-03-03',
        endDate: '2026-03-08',
        durationDays: 5,
        progressPct: 50,
        status: 'in_progress',
        predecessorLinks: [{ taskCode: '1.1', type: 'FC', lagDays: 0 }],
      } as any,
      {
        id: 't-3',
        projectId: 'proj-1',
        code: '1.3',
        name: 'Alistamiento Documental (Con holgura)',
        startDate: '2026-03-03',
        endDate: '2026-03-05',
        durationDays: 2,
        progressPct: 0,
        status: 'pending',
        predecessorLinks: [{ taskCode: '1.1', type: 'CC', lagDays: 0 }],
      } as any,
    ];

    const cpm = calculateWbsCpm(tasks, '2026-03-01');
    expect(cpm.cycleDetected).toBe(false);
    expect(cpm.criticalPathIds).toContain('t-2');

    const t2 = cpm.tasksWithCpm.find((t) => t.id === 't-2')!;
    const t3 = cpm.tasksWithCpm.find((t) => t.id === 't-3')!;
    expect(t2.autoIsCritical).toBe(true);
    expect(t2.totalFloatDays).toBe(0);
    expect(t3.autoIsCritical).toBe(false);
    expect(t3.totalFloatDays).toBeGreaterThan(0);

    // Cycle detection
    const cyclicTasks: WBSTask[] = [
      { ...tasks[0], predecessorLinks: [{ taskCode: '1.2', type: 'FC', lagDays: 0 }] } as any,
      tasks[1],
    ];
    const cyclicCpm = calculateWbsCpm(cyclicTasks, '2026-03-01');
    expect(cyclicCpm.cycleDetected).toBe(true);
    expect(cyclicCpm.cycleTaskCodes.length).toBeGreaterThanOrEqual(2);

    // Timesheet hours helper
    const hrs = computeTaskTimesheetHours(tasks[1], [
      { id: 'ts-a', projectId: 'proj-1', taskId: 't-2', hours: 6, status: 'approved' } as any,
      { id: 'ts-b', projectId: 'proj-1', taskId: 't-2', hours: 4, status: 'approved' } as any,
      { id: 'ts-c', projectId: 'proj-1', taskId: 't-2', hours: 5, status: 'draft' } as any,
      { id: 'ts-d', projectId: 'proj-1', taskId: 't-1', hours: 8, status: 'approved' } as any,
    ]);
    expect(hrs).toBe(10);
  });
});
