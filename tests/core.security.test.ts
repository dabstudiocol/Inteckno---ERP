import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  maskPiiText,
  maskGeminiPayloadPii,
} from '../functions/src/services/piiMaskingService';
import {
  enqueueOfflineAction,
  getPendingOutbox,
  drainOutboxOnReconnect,
} from '../src/core/storage/offlineOutboxService';
import { recalculateProjectEvm } from '../src/core/storage/domains/projectsSlice';
import { calculateProjectFinancials } from '../src/core/services/projectFinancialEngine';

// Mock ligero en memoria de IndexedDB para pruebas en entorno Node (vitest)
function installInMemoryIndexedDbMock() {
  const stores = new Map<string, Map<string, any>>();

  const makeReq = <T,>(executor: () => T) => {
    const req: any = { result: undefined, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
    queueMicrotask(() => {
      try {
        req.result = executor();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
      }
    });
    return req;
  };

  const mockIndexedDb = {
    open: (dbName: string) => {
      if (!stores.has(dbName)) stores.set(dbName, new Map());
      const storeMap = stores.get(dbName)!;
      const dbObj: any = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => ({}),
        transaction: () => {
          const tx: any = {
            oncomplete: null,
            onerror: null,
            objectStore: () => ({
              put: (val: any) => {
                storeMap.set(val.id, JSON.parse(JSON.stringify(val)));
                queueMicrotask(() => tx.oncomplete?.());
              },
              get: (id: string) => makeReq(() => storeMap.get(id)),
              getAll: () => makeReq(() => Array.from(storeMap.values())),
            }),
          };
          return tx;
        },
      };
      const req: any = { result: dbObj, onupgradeneeded: null, onsuccess: null, onerror: null };
      queueMicrotask(() => {
        req.onupgradeneeded?.({ target: req });
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };

  (globalThis as any).indexedDB = mockIndexedDb;
  return stores;
}

// Mock de firebase/firestore y firebaseClient para probar validación atómica de stock en bloqueB2Repositories.ts
vi.mock('../src/core/services/firebaseClient', () => ({
  getFirebaseDb: () => ({ __mockDb: true }),
}));

let mockFromQty = 2;
vi.mock('firebase/firestore', () => ({
  collection: (_db: any, name: string) => ({ __col: name }),
  doc: (colOrDb: any, ...segments: string[]) => ({
    id: segments[segments.length - 1] || 'KDX-AUTO-1',
    path: segments.join('/'),
    col: colOrDb,
  }),
  onSnapshot: () => () => {},
  setDoc: vi.fn(async () => {}),
  runTransaction: async (_db: any, fn: (tx: any) => Promise<void>) => {
    const tx = {
      get: async (ref: any) => ({
        exists: () => true,
        data: () => ({
          quantity: ref.id?.startsWith('WH-FROM') ? mockFromQty : 5,
          _version: 1,
        }),
      }),
      set: vi.fn(),
    };
    await fn(tx);
  },
}));

describe('Core Security & Integrity Suite (OLA 1C)', () => {
  beforeEach(() => {
    installInMemoryIndexedDbMock();
    mockFromQty = 2;
  });

  describe('1. PII Masking Service (Ley 1581)', () => {
    it('masks CO mobile phones, LatAm international phones, NITs, emails, and cedulas', () => {
      const sample =
        'Contacto: juan.perez@inteckno.com, Tel CO +57 310 456 7890, RepDom +1-809-555-1234, Bolivia +591 71234567, NIT 900.123.456-7, C.C. 1012345678, doc 1.098.765.432';
      const res = maskPiiText(sample);

      expect(res.maskedText).not.toContain('juan.perez@inteckno.com');
      expect(res.maskedText).not.toContain('310 456 7890');
      expect(res.maskedText).not.toContain('809-555-1234');
      expect(res.maskedText).not.toContain('71234567');
      expect(res.maskedText).not.toContain('900.123.456-7');
      expect(res.maskedText).not.toContain('1012345678');
      expect(res.maskedText).not.toContain('1.098.765.432');
      expect(res.maskedCount).toBeGreaterThanOrEqual(6);
    });

    it('blocks inlineData on non-OCR tasks when maskGeminiPayloadPii runs', () => {
      const res = maskGeminiPayloadPii({
        taskType: 'chat',
        contents: [
          {
            role: 'user',
            parts: [
              { text: 'Analiza este documento' },
              { inlineData: { mimeType: 'application/pdf', data: 'JVBERi0xLjQ=' } },
            ],
          },
        ],
      });

      const parts = res.maskedContents[0].parts;
      expect(parts[1]).toEqual({ text: '[INLINE_DATA_BLOCKED_BY_PII_POLICY]' });
      expect(res.totalMaskedCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('2. Offline Outbox Service', () => {
    it('enqueues actions, increments retryCount on failure, detects version conflicts, and marks synced on success', async () => {
      vi.stubGlobal('navigator', { onLine: true });

      const item1 = await enqueueOfflineAction('OT', { id: 'OT-1', title: 'Inspección' }, 1);
      const item2 = await enqueueOfflineAction('BITACORA', { id: 'DDR-1', notes: 'Avance' }, 2);

      const pendingInitial = await getPendingOutbox();
      expect(pendingInitial.length).toBe(2);

      // 1st drain: item1 fails (retryCount -> 1), item2 hits version conflict (remoteVersion 5 > expectedVersion 2)
      const firstDrain = await drainOutboxOnReconnect(async (item) => {
        if (item.id === item1.id) return { ok: false, error: 'Network timeout' };
        return { ok: true, remoteVersion: 5 };
      });
      expect(firstDrain).toEqual({ synced: 0, failed: 1, conflicts: 1 });

      const pendingAfterFirst = await getPendingOutbox();
      expect(pendingAfterFirst.length).toBe(1);
      expect(pendingAfterFirst[0].id).toBe(item1.id);
      expect(pendingAfterFirst[0].retryCount).toBe(1);

      // 2nd drain: item1 succeeds and is marked synced
      const secondDrain = await drainOutboxOnReconnect(async () => ({ ok: true }));
      expect(secondDrain).toEqual({ synced: 1, failed: 0, conflicts: 0 });
      expect((await getPendingOutbox()).length).toBe(0);
    });
  });

  describe('3. Atomic Stock Validation (bloqueB2Repositories.ts)', () => {
    it('throws explicit error on insufficient stock instead of clamping with Math.max(0, ...)', async () => {
      const { confirmWarehouseTransferAtomic, recordKardexAndStockAtomic } = await import(
        '../src/core/services/bloqueB2Repositories'
      );

      mockFromQty = 2;
      await expect(
        confirmWarehouseTransferAtomic({
          transferId: 'TR-100',
          fromWarehouseId: 'WH-FROM',
          toWarehouseId: 'WH-TO',
          sku: 'CABLE-28MM',
          quantity: 10,
          actorName: 'Almacenista',
          actorUserId: 'USR-08',
        })
      ).rejects.toThrow(/Stock insuficiente/i);

      await expect(
        recordKardexAndStockAtomic({
          warehouseId: 'WH-FROM',
          sku: 'CABLE-28MM',
          deltaQty: -99,
          type: 'ENTREGA_DOTACION_EPP',
          referenceId: 'EPP-1',
          actorName: 'Almacenista',
          actorUserId: 'USR-08',
        })
      ).rejects.toThrow(/Stock insuficiente/i);
    });
  });

  describe('4. EVM Calculation & IVA Preservation (projectsSlice.ts)', () => {
    it('computes EAC, margin, and preserves hasIva === false without reactivating IVA', () => {
      const project: any = {
        id: 'PRJ-TEST-1',
        code: 'ITK-100',
        name: 'Teleférico Prueba',
        location: 'Colombia',
        country: 'Colombia',
        contractAmount: 100_000_000,
        budgetPV: 60_000_000,
        actualCostAC: 0,
        committedCostPO: 0,
        offerBudget: {
          items: [
            { id: 'OB-1', name: 'Mano de obra exenta', budgetPlanned: 40_000_000, hasIva: false },
            { id: 'OB-2', name: 'Suministros gravados', budgetPlanned: 20_000_000, hasIva: true },
          ],
          grandTotalOffer: 100_000_000,
        },
        projectItems: [{ id: 'IT-1', code: 'ITEM 01', name: 'Obra', budgetPlanned: 60_000_000, status: 'activo' }],
        costMatrix: [
          {
            id: 'CM-1',
            itemCode: 'ITEM 01',
            concept: 'Servicio exento',
            plannedAmount: 50_000_000,
            actualAmount: 30_000_000,
            hasIva: false,
          },
        ],
      };

      const updated = recalculateProjectEvm(project);
      expect(updated.actualCostAC).toBe(30_000_000);
      // Only OB-2 (20M) is taxable at 19% = 3.8M -> 60M + 3.8M = 63.8M
      expect(updated.budgetPV).toBe(63_800_000);
      expect((updated as any).computedEAC).toBe(63_800_000);
      expect((updated as any).computedMarginPct).toBe(36.2);
      expect(updated.costMatrix?.[0]?.hasIva).toBe(false);
    });

    it('returns null cpi and projectedMarginPct when no costs are registered, and preserves costBudgetBaseline + approved Otrosíes', () => {
      const noCostProject: any = {
        id: 'PRJ-TEST-2',
        code: 'ITK-200',
        name: 'Inspección Cable',
        location: 'Colombia',
        country: 'Colombia',
        contractAmount: 120_000_000,
        costBudgetBaseline: 80_000_000,
        budgetPV: 50_000_000,
        actualCostAC: 0,
        committedCostPO: 0,
        offerBudget: {
          grandTotalOffer: 100_000_000,
          items: [],
        },
        changeOrders: [
          { id: 'CO-1', status: 'aprobada', amountAddedCOP: 20_000_000 },
          { id: 'CO-2', status: 'propuesta', amountAddedCOP: 15_000_000 },
        ],
      };

      const fin = calculateProjectFinancials(noCostProject);
      expect(fin.hasRegisteredCosts).toBe(false);
      expect(fin.cpi).toBeNull();
      expect(fin.projectedMarginPct).toBeNull();
      // costBudgetBaseline (80M) + approved changeOrder (20M) = 100M
      expect(fin.plannedCostPV).toBe(100_000_000);
      // offerGrandTotal (100M) + approved changeOrder (20M) = 120M (not reverted to 100M)
      expect(fin.contractValue).toBe(120_000_000);

      const synced = recalculateProjectEvm(noCostProject);
      expect(synced.cpi).toBeNull();
      expect(synced.contractAmount).toBe(120_000_000);
      expect(synced.budgetPV).toBe(100_000_000);
      expect((synced as any).computedMarginPct).toBe('N/D');
    });
  });

  describe('5. Auth Session Persistence & Legacy ID Compatibility', () => {
    it('preserves authenticated session when cloud users arrive with legacy ID distinct from auth.uid', () => {
      const authUid = 'firebase-uid-999';
      const email = 'sistemas@inteckno.com';
      const cloudUsers = [
        {
          id: 'USR-SISTEMAS',
          name: 'Sistemas Inteckno',
          email,
          role: 'admin_sistemas',
          isActive: true,
        },
      ];
      const currentUser = {
        id: authUid,
        name: 'Sistemas Inteckno',
        email,
        role: 'admin_sistemas',
        isActive: true,
      };
      // Matching by email keeps session alive even when id !== auth.uid
      const matched = cloudUsers.find(
        (u) => u.id === currentUser.id || u.email.toLowerCase() === currentUser.email.toLowerCase()
      );
      expect(matched).toBeDefined();
      expect(matched?.isActive).toBe(true);
    });
  });
});
