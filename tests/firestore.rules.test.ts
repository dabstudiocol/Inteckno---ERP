import fs from 'node:fs';
import path from 'node:path';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';

const PROJECT_ID = 'inteckno-erp-rules-test';

let testEnv: RulesTestEnvironment;

function techContext(uid = 'auth-tech-1', erpUserId = 'USR-10', email = 'tech1@inteckno.com') {
  return testEnv.authenticatedContext(uid, {
    email,
    email_verified: true,
    role: 'tecnico_stc',
    active: true,
    erpUserId,
  });
}

function managerContext(uid = 'auth-mgr-1', erpUserId = 'USR-05', email = 'mgr1@inteckno.com') {
  return testEnv.authenticatedContext(uid, {
    email,
    email_verified: true,
    role: 'gerente_proyectos',
    active: true,
    erpUserId,
  });
}

function adminContext(uid = 'auth-adm-1', erpUserId = 'USR-01', email = 'admin1@inteckno.com') {
  return testEnv.authenticatedContext(uid, {
    email,
    email_verified: true,
    role: 'admin_sistemas',
    admin: true,
    active: true,
    erpUserId,
  });
}

describe('Inteckno ERP Zero-Trust Firestore Rules (OLA 1A)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'USR-10'), {
        id: 'USR-10',
        name: 'Técnico Uno',
        email: 'tech1@inteckno.com',
        role: 'tecnico_stc',
        isActive: true,
      });
      await setDoc(doc(db, 'users', 'USR-11'), {
        id: 'USR-11',
        name: 'Técnico Dos',
        email: 'tech2@inteckno.com',
        role: 'tecnico_stc',
        nationalId: '10101010',
        isActive: true,
      });
      await setDoc(doc(db, 'user_directory', 'USR-11'), {
        id: 'USR-11',
        name: 'Técnico Dos',
        role: 'tecnico_stc',
        roleLabel: 'Técnico STC',
        department: 'Operaciones',
        avatarColor: '#00668F',
        isActive: true,
      });
      await setDoc(doc(db, 'employees', 'USR-11'), {
        id: 'USR-11',
        name: 'Técnico Dos',
        baseSalaryCOP: 3500000,
      });
      await setDoc(doc(db, 'erp_backups', 'BKP-001'), {
        id: 'BKP-001',
        createdAt: '2026-11-25T10:00:00Z',
        createdBy: 'USR-01',
        module: 'projects',
      });
      await setDoc(doc(db, 'timesheets', 'TS-10'), {
        id: 'TS-10',
        userId: 'USR-10',
        projectId: 'PRJ-01',
        hours: 8,
        date: '2026-11-25',
        status: 'draft',
      });
      await setDoc(doc(db, 'timesheets', 'TS-MGR'), {
        id: 'TS-MGR',
        userId: 'USR-05',
        projectId: 'PRJ-01',
        hours: 8,
        date: '2026-11-25',
        status: 'submitted',
      });
      await setDoc(doc(db, 'audit_logs', 'LOG-001'), {
        id: 'LOG-001',
        timestamp: '2026-11-25T10:00:00Z',
        action: 'CREATE_PROJECT',
        performedByUserId: 'USR-01',
        details: 'Creación inicial',
      });
      await setDoc(doc(db, 'erp_kardex', 'KDX-001'), {
        id: 'KDX-001',
        productId: 'PROD-1',
        productSku: 'SKU-1',
        productName: 'Cable',
        userId: 'USR-01',
        previousStock: 10,
        newStock: 9,
        delta: -1,
        timestamp: '2026-11-25T10:00:00Z',
      });
      await setDoc(doc(db, 'dian_invoices', 'INV-001'), {
        id: 'INV-001',
        invoiceNumber: 'FE-1',
        total: 1000000,
      });
    });
  });

  it('denies erp_backups read and write for non-admin users', async () => {
    const db = techContext().firestore();
    await assertFails(getDoc(doc(db, 'erp_backups', 'BKP-001')));
    await assertFails(
      setDoc(doc(db, 'erp_backups', 'BKP-002'), {
        id: 'BKP-002',
        createdAt: '2026-11-25T10:00:00Z',
        createdBy: 'USR-10',
      })
    );
  });

  it('allows admin to read erp_backups but denies client writes', async () => {
    const db = adminContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'erp_backups', 'BKP-001')));
    await assertFails(
      setDoc(doc(db, 'erp_backups', 'BKP-002'), {
        id: 'BKP-002',
        createdAt: '2026-11-25T10:00:00Z',
        createdBy: 'USR-01',
      })
    );
  });

  it('denies tecnico_stc reading another user PII in users and employees', async () => {
    const db = techContext().firestore();
    await assertFails(getDoc(doc(db, 'users', 'USR-11')));
    await assertFails(getDoc(doc(db, 'employees', 'USR-11')));
  });

  it('allows user to read own profile via erpUserId and read user_directory', async () => {
    const db = techContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'users', 'USR-10')));
    await assertSucceeds(getDoc(doc(db, 'user_directory', 'USR-11')));
  });

  it('allows user to read own profile via verified email claim even if erpUserId differs', async () => {
    const ctx = testEnv.authenticatedContext('auth-email-only', {
      email: 'tech1@inteckno.com',
      email_verified: true,
      role: 'tecnico_stc',
      active: true,
    });
    await assertSucceeds(getDoc(doc(ctx.firestore(), 'users', 'USR-10')));
  });

  it('enforces SoD on timesheets (prevents self-approval by manager)', async () => {
    const db = managerContext().firestore();
    await assertFails(
      updateDoc(doc(db, 'timesheets', 'TS-MGR'), {
        status: 'approved',
        approvedBy: 'USR-05',
      })
    );
  });

  it('denies editing another user draft timesheet', async () => {
    const otherTech = techContext('auth-tech-2', 'USR-11', 'tech2@inteckno.com').firestore();
    await assertFails(
      updateDoc(doc(otherTech, 'timesheets', 'TS-10'), {
        hours: 12,
      })
    );
  });

  it('denies delete on audit_logs, erp_kardex, and dian_invoices even for admin', async () => {
    const db = adminContext().firestore();
    await assertFails(deleteDoc(doc(db, 'audit_logs', 'LOG-001')));
    await assertFails(deleteDoc(doc(db, 'erp_kardex', 'KDX-001')));
    await assertFails(deleteDoc(doc(db, 'dian_invoices', 'INV-001')));
  });

  it('denies spoofing performedByUserId in audit_logs', async () => {
    const db = techContext().firestore();
    await assertFails(
      setDoc(doc(db, 'audit_logs', 'LOG-SPOOF'), {
        id: 'LOG-SPOOF',
        timestamp: '2026-11-25T10:00:00Z',
        action: 'FAKE_ACTION',
        performedByUserId: 'USR-01',
        details: 'Intento de suplantación',
      })
    );
  });

  it('restricts vacation_requests and worker_certifications read to owner, HR, manager, or admin', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'vacation_requests', 'VAC-11'), {
        id: 'VAC-11',
        userId: 'USR-11',
        days: 5,
      });
      await setDoc(doc(adminDb, 'worker_certifications', 'CERT-11'), {
        id: 'CERT-11',
        employeeId: 'USR-11',
        name: 'Alturas',
      });
    });

    const tech1Db = techContext().firestore();
    const tech2Db = techContext('auth-tech-2', 'USR-11', 'tech2@inteckno.com').firestore();
    await assertFails(getDoc(doc(tech1Db, 'vacation_requests', 'VAC-11')));
    await assertFails(getDoc(doc(tech1Db, 'worker_certifications', 'CERT-11')));
    await assertSucceeds(getDoc(doc(tech2Db, 'vacation_requests', 'VAC-11')));
    await assertSucceeds(getDoc(doc(tech2Db, 'worker_certifications', 'CERT-11')));
  });

  it('enforces docScope retrocompatibility and ISO 9001 Aprobado immutability in documents', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'documents', 'DOC-LEGACY'), {
        id: 'DOC-LEGACY',
        title: 'Manual Histórico',
        category: 'manuales_stc',
      });
      await setDoc(doc(db, 'documents', 'DOC-APROBADO'), {
        id: 'DOC-APROBADO',
        title: 'Procedimiento SGC',
        category: 'procedimientos',
        docScope: 'corporate_edms',
        isoStatus: 'Aprobado',
      });
    });

    const techDb = techContext().firestore();
    const mgrDb = managerContext().firestore();

    // Retrocompatibilidad: documento histórico sin docScope es legible
    await assertSucceeds(getDoc(doc(techDb, 'documents', 'DOC-LEGACY')));
    // engineering_eto exige projectId no vacío
    await assertFails(
      setDoc(doc(techDb, 'documents', 'DOC-ETO-BAD'), {
        id: 'DOC-ETO-BAD',
        title: 'Plano sin proyecto',
        category: 'planos',
        docScope: 'engineering_eto',
      })
    );
    // Bloqueo de eliminación y edición libre de documentos Aprobado
    await assertFails(deleteDoc(doc(mgrDb, 'documents', 'DOC-APROBADO')));
    await assertFails(
      updateDoc(doc(techDb, 'documents', 'DOC-APROBADO'), {
        title: 'Alterado',
      })
    );
  });

  it('enforces SoD on compliance_due_diligence, allows entity_comments, and rejects audioData in chat_messages', async () => {
    const complianceDb = testEnv.authenticatedContext('auth-comp-1', {
      email: 'comp@inteckno.com',
      email_verified: true,
      role: 'oficial_cumplimiento',
      active: true,
      erpUserId: 'USR-COMP',
    }).firestore();
    const techDb = techContext().firestore();

    await assertSucceeds(
      setDoc(doc(techDb, 'compliance_due_diligence', 'DD-01'), {
        id: 'DD-01',
        entityId: '900123456',
        entityName: 'Proveedor Prueba',
        status: 'PENDIENTE',
      })
    );
    await assertFails(
      updateDoc(doc(techDb, 'compliance_due_diligence', 'DD-01'), {
        status: 'APROBADO',
      })
    );
    await assertSucceeds(
      updateDoc(doc(complianceDb, 'compliance_due_diligence', 'DD-01'), {
        status: 'APROBADO',
      })
    );

    await assertSucceeds(
      setDoc(doc(techDb, 'entity_comments', 'CMT-01'), {
        entityType: 'project',
        entityId: 'PRJ-01',
        authorId: 'USR-10',
        text: 'Avance verificado en estación.',
      })
    );

    await assertSucceeds(
      setDoc(doc(techDb, 'entity_comments', 'CMT-02'), {
        entityType: 'project_change_order',
        entityId: 'CO-01',
        authorId: 'USR-10',
        text: 'Observación sobre otrosí de obra.',
      })
    );

    await assertFails(
      setDoc(doc(techDb, 'chat_messages', 'MSG-AUDIO'), {
        id: 'MSG-AUDIO',
        channel: 'general',
        senderId: 'USR-10',
        senderName: 'Técnico Uno',
        text: 'Audio',
        timestamp: '2026-11-25T15:00:00Z',
        audioData: 'data:audio/webm;base64,AAAA',
      })
    );
  });

  it('enforces SoD on contracts (draft creation, activation/addendum restriction, no delete) and validates opportunity stages', async () => {
    const commercialDb = testEnv.authenticatedContext('auth-comm-1', {
      email: 'comercial@inteckno.com',
      email_verified: true,
      role: 'analista_comercial',
      active: true,
      erpUserId: 'USR-COMM',
    }).firestore();
    const mgrDb = managerContext().firestore();
    const admDb = adminContext().firestore();

    // Commercial user cannot create contract directly as activo
    await assertFails(
      setDoc(doc(commercialDb, 'contracts', 'CTR-BAD'), {
        id: 'CTR-BAD',
        contractNumber: 'CTO-2026-BAD',
        title: 'Contrato Directo Activo',
        clientName: 'Metro',
        status: 'activo',
      })
    );

    // Commercial user can create contract as borrador
    await assertSucceeds(
      setDoc(doc(commercialDb, 'contracts', 'CTR-01'), {
        id: 'CTR-01',
        contractNumber: 'CTO-2026-01',
        title: 'Mantenimiento STC',
        clientName: 'Metro',
        status: 'borrador',
        contractValueCOP: 100000000,
        addendums: [],
      })
    );

    // Commercial user cannot activate contract or approve addendums (SoD)
    await assertFails(
      updateDoc(doc(commercialDb, 'contracts', 'CTR-01'), {
        status: 'activo',
      })
    );
    await assertFails(
      updateDoc(doc(commercialDb, 'contracts', 'CTR-01'), {
        contractValueCOP: 120000000,
        addendums: [{ id: 'OTR-1', code: 'OTR-01', title: 'Adición', valueDeltaCOP: 20000000 }],
      })
    );

    // Manager can activate contract and approve addendums
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'contracts', 'CTR-01'), {
        status: 'activo',
      })
    );

    // Nobody (not even admin) can physically delete contracts
    await assertFails(deleteDoc(doc(admDb, 'contracts', 'CTR-01')));

    // Opportunity rejects invalid pipeline stage
    await assertFails(
      setDoc(doc(commercialDb, 'opportunities', 'OPP-BAD'), {
        id: 'OPP-BAD',
        code: 'OPP-999',
        title: 'Oportunidad Inválida',
        clientName: 'Metro',
        stage: 'etapa_inventada',
      })
    );
  });

  it('enforces SoD on projects (restricts contractAmount, changeOrders, and closing to admin/manager while allowing normal updates)', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'projects', 'PRJ-SOD'), {
        id: 'PRJ-SOD',
        code: 'STC-2026-01',
        name: 'Teleférico SoD',
        clientName: 'Metro',
        status: 'active',
        contractAmount: 100000000,
        changeOrders: [],
        actualCostAC: 10000000,
      });
    });

    const techDb = techContext().firestore();
    const mgrDb = managerContext().firestore();
    const admDb = adminContext().firestore();

    // Standard authorized user can perform normal operational updates
    await assertSucceeds(
      updateDoc(doc(techDb, 'projects', 'PRJ-SOD'), {
        actualCostAC: 15000000,
        status: 'in_progress',
      })
    );

    // Standard user cannot modify contractAmount, changeOrders, or close project
    await assertFails(
      updateDoc(doc(techDb, 'projects', 'PRJ-SOD'), {
        contractAmount: 120000000,
      })
    );
    await assertFails(
      updateDoc(doc(techDb, 'projects', 'PRJ-SOD'), {
        changeOrders: [{ id: 'CO-1', title: 'Otrosí 1', amount: 20000000 }],
      })
    );
    await assertFails(
      updateDoc(doc(techDb, 'projects', 'PRJ-SOD'), {
        status: 'closed',
      })
    );
    await assertFails(
      updateDoc(doc(techDb, 'projects', 'PRJ-SOD'), {
        status: 'completed',
      })
    );

    // Manager and Admin can modify contractAmount, changeOrders, and close/complete project
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'projects', 'PRJ-SOD'), {
        contractAmount: 120000000,
        changeOrders: [{ id: 'CO-1', title: 'Otrosí 1', amount: 20000000 }],
        status: 'closed',
      })
    );
    await assertSucceeds(
      updateDoc(doc(admDb, 'projects', 'PRJ-SOD'), {
        status: 'completed',
      })
    );
  });

  it('enforces Project-Centric schema validation on projects/{projectId}/wbs_tasks/{taskId}', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'projects', 'PRJ-01', 'wbs_tasks', 'TSK-OLD'), {
        id: 'TSK-OLD',
        projectId: 'PRJ-01',
        name: 'Tarea Existente',
        plannedHours: 10,
        actualHours: 2,
        progressPct: 20,
      });
    });

    const techDb = techContext().firestore();
    const admDb = adminContext().firestore();

    await assertSucceeds(getDoc(doc(techDb, 'projects', 'PRJ-01', 'wbs_tasks', 'TSK-OLD')));
    await assertSucceeds(
      setDoc(doc(admDb, 'projects', 'PRJ-01', 'wbs_tasks', 'TSK-NEW'), {
        id: 'TSK-NEW',
        projectId: 'PRJ-01',
        name: 'Nueva Tarea WBS Subcolección',
        plannedHours: 24,
        actualHours: 0,
        progressPct: 0,
      })
    );
    await assertFails(
      setDoc(doc(admDb, 'projects', 'PRJ-01', 'wbs_tasks', 'TSK-BAD'), {
        id: 'TSK-BAD',
        projectId: 'PRJ-OTHER',
        name: 'ProjectId Mismatch',
        plannedHours: -5,
        actualHours: 0,
        progressPct: 150,
      })
    );
  });

  it('blocks legacy collections (costMatrices, stc_projects, clients, erp_system, Spanish mirrors)', async () => {
    const admDb = adminContext().firestore();
    const mgrDb = managerContext().firestore();

    await assertFails(setDoc(doc(mgrDb, 'costMatrices', 'MAT-OK'), { projectId: 'PRJ-01', items: [] }));
    await assertFails(setDoc(doc(admDb, 'stc_projects', 'STC-1'), { id: 'STC-1', name: 'Legacy' }));
    await assertFails(setDoc(doc(admDb, 'clients', 'CL-1'), { id: 'CL-1', name: 'Legacy' }));
    await assertFails(setDoc(doc(admDb, 'erp_system', 'radar_opportunities'), { items: [] }));
    await assertFails(setDoc(doc(admDb, 'cajas_menores', 'CM-1'), { id: 'CM-1' }));
    await assertFails(setDoc(doc(admDb, 'bodegas', 'BOD-1'), { id: 'BOD-1' }));
  });

  it('freezes purchase_orders items and amounts after gmApproved == true and blocks HSEQ from dian_payroll', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'purchase_orders', 'PO-LOCKED'), {
        id: 'PO-LOCKED',
        orderNumber: 'OC-2026-0099',
        supplierId: 'SUP-01',
        createdByUserId: 'USR-05',
        gmApproved: true,
        status: 'approved',
        totalAmountCOP: 5000000,
        totalAmountUSD: 1200,
        items: [{ sku: 'CAB-01', qty: 2, unitPriceCOP: 2500000 }],
      });
      await setDoc(doc(db, 'dian_payroll', 'PAY-01'), {
        id: 'PAY-01',
        employeeId: 'EMP-01',
        dianStatus: 'transmitido',
        netPayCOP: 4500000,
      });
    });

    const mgrDb = managerContext().firestore();
    const hseqDb = testEnv.authenticatedContext('auth-hseq-payroll', {
      email: 'hseq-pay@inteckno.com',
      email_verified: true,
      role: 'hseq',
      active: true,
      erpUserId: 'USR-HSEQ',
    }).firestore();

    // Post-approval immutability: cannot alter totalAmountCOP or revert gmApproved
    await assertFails(updateDoc(doc(mgrDb, 'purchase_orders', 'PO-LOCKED'), { totalAmountCOP: 9999999 }));
    await assertFails(updateDoc(doc(mgrDb, 'purchase_orders', 'PO-LOCKED'), { gmApproved: false }));
    // Controlled logistics receipt transition IS allowed
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'purchase_orders', 'PO-LOCKED'), {
        status: 'received',
        deliveryStatus: 'entregado',
        physicalReceiptDone: true,
        updatedAt: new Date().toISOString(),
      })
    );

    // HSEQ must be strictly blocked from reading dian_payroll
    await assertFails(getDoc(doc(hseqDb, 'dian_payroll', 'PAY-01')));

    // Audit logs are strictly append-only (no update/delete)
    const admDb = adminContext().firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'audit_logs', 'LOG-IMMUTABLE'), {
        id: 'LOG-IMMUTABLE',
        action: 'TEST',
        performedByUserId: 'USR-01',
      });
    });
    await assertFails(updateDoc(doc(admDb, 'audit_logs', 'LOG-IMMUTABLE'), { action: 'TAMPERED' }));
    await assertFails(deleteDoc(doc(admDb, 'audit_logs', 'LOG-IMMUTABLE')));
  });

  it('enforces RBAC and isBaseGranularEntity on cable_inspections (EN 12927)', async () => {
    const techDb = techContext().firestore();
    const mgrDb = managerContext().firestore();
    const admDb = adminContext().firestore();
    const hseqDb = testEnv.authenticatedContext('auth-hseq-1', {
      email: 'hseq1@inteckno.com',
      email_verified: true,
      role: 'hseq',
      active: true,
      erpUserId: 'USR-20',
    }).firestore();
    const unauthorizedDb = testEnv.authenticatedContext('auth-ext-1', {
      email: 'contador@inteckno.com',
      email_verified: true,
      role: 'contador_externo',
      active: true,
      erpUserId: 'USR-30',
    }).firestore();
    const unauthDb = testEnv.unauthenticatedContext().firestore();

    // Authorized roles can create with valid isBaseGranularEntity + EN 12927 schema
    await assertSucceeds(
      setDoc(doc(techDb, 'cable_inspections', 'CBL-INSP-01'), {
        id: 'CBL-INSP-01',
        projectId: 'PRJ-01',
        cableCode: 'CBL-STC-01',
        reelCode: 'REEL-01',
        lmaPct: 1.5,
        discardVerdict: 'APTO',
        standard: 'EN 12927',
        result: 'apto',
        createdAt: '2026-11-26T00:00:00Z',
      })
    );
    await assertSucceeds(
      setDoc(doc(hseqDb, 'cable_inspections', 'CBL-INSP-02'), {
        id: 'CBL-INSP-02',
        projectId: 'PRJ-01',
        cableCode: 'CBL-STC-02',
        reelCode: 'REEL-02',
        lmaPct: 4.2,
        discardVerdict: 'OBSERVACION',
        standard: 'EN 12927',
        result: 'observacion',
      })
    );

    // Authorized roles (operations, hseq, manager, admin) can read and update with valid schema
    await assertSucceeds(getDoc(doc(techDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertSucceeds(getDoc(doc(hseqDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertSucceeds(getDoc(doc(mgrDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertSucceeds(getDoc(doc(admDb, 'cable_inspections', 'CBL-INSP-01')));

    await assertSucceeds(
      updateDoc(doc(mgrDb, 'cable_inspections', 'CBL-INSP-01'), {
        discardVerdict: 'DESCARTE_OBLIGATORIO',
        result: 'critico',
        updatedAt: '2026-11-26T01:00:00Z',
      })
    );

    // Invalid isBaseGranularEntity payloads are rejected even for authorized roles
    await assertFails(
      setDoc(doc(techDb, 'cable_inspections', 'CBL-BAD-NO-ID'), {
        projectId: 'PRJ-01',
        reelCode: 'REEL-01',
        lmaPct: 0,
        discardVerdict: 'APTO',
        standard: 'EN 12927',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'cable_inspections', 'CBL-BAD-MISMATCH'), {
        id: 'OTHER-ID',
        projectId: 'PRJ-01',
        reelCode: 'REEL-01',
        lmaPct: 0,
        discardVerdict: 'APTO',
      })
    );
    await assertFails(
      updateDoc(doc(mgrDb, 'cable_inspections', 'CBL-INSP-01'), {
        password: 'leak',
      })
    );

    // Unauthorized roles and unauthenticated users are rejected on read/write
    await assertFails(getDoc(doc(unauthorizedDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(getDoc(doc(unauthDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(
      setDoc(doc(unauthorizedDb, 'cable_inspections', 'CBL-INSP-03'), {
        id: 'CBL-INSP-03',
        projectId: 'PRJ-01',
        reelCode: 'REEL-03',
        lmaPct: 0.5,
        discardVerdict: 'APTO',
      })
    );
    await assertFails(
      updateDoc(doc(unauthorizedDb, 'cable_inspections', 'CBL-INSP-01'), {
        result: 'hacked',
      })
    );

    // Delete is strictly forbidden (EN 12927 immutability), even for admin
    await assertFails(deleteDoc(doc(techDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(deleteDoc(doc(hseqDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(deleteDoc(doc(mgrDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(deleteDoc(doc(unauthorizedDb, 'cable_inspections', 'CBL-INSP-01')));
    await assertFails(deleteDoc(doc(admDb, 'cable_inspections', 'CBL-INSP-01')));
  });

  it('enforces SoD on purchase_orders GM approval transition while allowing operational edits (F5-5A-03)', async () => {
    const purchasingDb = testEnv.authenticatedContext('auth-purch-1', {
      email: 'almacen@inteckno.com',
      email_verified: true,
      role: 'almacenista',
      active: true,
      erpUserId: 'USR-15',
    }).firestore();
    const mgrDb = managerContext('auth-mgr-1', 'USR-05', 'mgr1@inteckno.com').firestore();
    const otherMgrDb = managerContext('auth-mgr-2', 'USR-06', 'mgr2@inteckno.com').firestore();
    const admDb = adminContext('auth-adm-1', 'USR-01', 'admin1@inteckno.com').firestore();

    // Purchasing can create with gmApproved: false, but not gmApproved: true
    await assertSucceeds(
      setDoc(doc(purchasingDb, 'purchase_orders', 'PO-100'), {
        id: 'PO-100',
        orderNumber: 'OC-2026-100',
        supplierId: 'SUP-01',
        supplierName: 'Proveedor Cables S.A.S.',
        totalAmountUSD: 1000,
        totalAmountCOP: 4000000,
        status: 'draft',
        gmApproved: false,
        items: [{ description: 'Cable', qty: 1 }],
        createdByUserId: 'USR-15',
      })
    );
    await assertFails(
      setDoc(doc(purchasingDb, 'purchase_orders', 'PO-101'), {
        id: 'PO-101',
        orderNumber: 'OC-2026-101',
        supplierId: 'SUP-01',
        supplierName: 'Proveedor Cables S.A.S.',
        totalAmountUSD: 1000,
        totalAmountCOP: 4000000,
        status: 'approved',
        gmApproved: true,
        items: [{ description: 'Cable', qty: 1 }],
        createdByUserId: 'USR-15',
      })
    );

    // Manager creates a PO with gmApproved: false
    await assertSucceeds(
      setDoc(doc(mgrDb, 'purchase_orders', 'PO-200'), {
        id: 'PO-200',
        orderNumber: 'OC-2026-200',
        supplierId: 'SUP-01',
        supplierName: 'Proveedor Cables S.A.S.',
        totalAmountUSD: 2500,
        totalAmountCOP: 10000000,
        status: 'draft',
        gmApproved: false,
        items: [{ description: 'Polea', qty: 2 }],
        createdByUserId: 'USR-05',
      })
    );

    // Operational edits while gmApproved remains false are allowed
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'purchase_orders', 'PO-200'), {
        status: 'pending_gm_approval',
        notes: 'Lista para revisión de gerencia',
      })
    );
    await assertSucceeds(
      updateDoc(doc(purchasingDb, 'purchase_orders', 'PO-100'), {
        status: 'pending_gm_approval',
        notes: 'Cotización adjunta',
      })
    );

    // SoD: creator (even if manager) cannot self-approve GM (gmApproved: false -> true)
    await assertFails(
      updateDoc(doc(mgrDb, 'purchase_orders', 'PO-200'), {
        gmApproved: true,
        status: 'approved',
      })
    );

    // Non-manager/non-admin cannot approve GM even if different from creator
    await assertFails(
      updateDoc(doc(purchasingDb, 'purchase_orders', 'PO-200'), {
        gmApproved: true,
        status: 'approved',
      })
    );

    // A different manager or admin can approve GM (gmApproved: false -> true)
    await assertSucceeds(
      updateDoc(doc(otherMgrDb, 'purchase_orders', 'PO-200'), {
        gmApproved: true,
        status: 'approved',
      })
    );
    await assertSucceeds(
      updateDoc(doc(admDb, 'purchase_orders', 'PO-100'), {
        gmApproved: true,
        status: 'approved',
      })
    );
  });

  it('enforces SoD on inventory_writeoffs approval/rejection transition (F5-5A-03)', async () => {
    const mgrDb = managerContext('auth-mgr-1', 'USR-05', 'mgr1@inteckno.com').firestore();
    const otherMgrDb = managerContext('auth-mgr-2', 'USR-06', 'mgr2@inteckno.com').firestore();
    const admDb = adminContext('auth-adm-1', 'USR-01', 'admin1@inteckno.com').firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'inventory_writeoffs', 'WO-100'), {
        id: 'WO-100',
        productId: 'PROD-1',
        productName: 'Cable de Acero 10mm',
        cantidad: 5,
        estado: 'PENDIENTE_APROBACION_GERENCIA',
        solicitanteId: 'USR-05',
      });
      await setDoc(doc(db, 'inventory_writeoffs', 'WO-101'), {
        id: 'WO-101',
        productId: 'PROD-2',
        productName: 'Sensor MRT',
        cantidad: 1,
        estado: 'PENDIENTE_APROBACION_GERENCIA',
        solicitanteId: 'USR-05',
      });
    });

    // SoD: solicitante (even if manager) cannot approve or reject their own write-off
    await assertFails(
      updateDoc(doc(mgrDb, 'inventory_writeoffs', 'WO-100'), {
        estado: 'APROBADO_GERENCIA',
      })
    );
    await assertFails(
      updateDoc(doc(mgrDb, 'inventory_writeoffs', 'WO-101'), {
        estado: 'RECHAZADO_GERENCIA',
      })
    );

    // Different manager or admin can approve or reject
    await assertSucceeds(
      updateDoc(doc(otherMgrDb, 'inventory_writeoffs', 'WO-100'), {
        estado: 'APROBADO_GERENCIA',
      })
    );
    await assertSucceeds(
      updateDoc(doc(admDb, 'inventory_writeoffs', 'WO-101'), {
        estado: 'RECHAZADO_GERENCIA',
      })
    );
  });

  it('enforces RBAC, granular validation, and immutable delete on qc_quarantine (F5-5B-03)', async () => {
    const admDb = adminContext('auth-adm-1', 'USR-01', 'admin1@inteckno.com').firestore();
    const mgrDb = managerContext('auth-mgr-1', 'USR-05', 'mgr1@inteckno.com').firestore();
    const hseqDb = testEnv
      .authenticatedContext('auth-hseq-1', {
        email: 'hseq1@inteckno.com',
        email_verified: true,
        role: 'hseq',
        active: true,
        erpUserId: 'USR-20',
      })
      .firestore();
    const accountantDb = testEnv
      .authenticatedContext('auth-acc-1', {
        email: 'acc1@inteckno.com',
        email_verified: true,
        role: 'contador_externo',
        active: true,
        erpUserId: 'USR-30',
      })
      .firestore();
    const unauthDb = testEnv.unauthenticatedContext().firestore();

    // Authorized roles can create valid qc_quarantine records
    await assertSucceeds(
      setDoc(doc(mgrDb, 'qc_quarantine', 'QC-001'), {
        id: 'QC-001',
        productId: 'PROD-1',
        lotNumber: 'LOT-2026-01',
        quantity: 3,
        reason: 'Pendiente inspección dimensional',
        status: 'quarantined',
      })
    );

    // Authorized roles (admin, manager, hseq) can read and update
    await assertSucceeds(getDoc(doc(admDb, 'qc_quarantine', 'QC-001')));
    await assertSucceeds(getDoc(doc(hseqDb, 'qc_quarantine', 'QC-001')));
    await assertSucceeds(
      updateDoc(doc(hseqDb, 'qc_quarantine', 'QC-001'), {
        status: 'released',
        inspectedBy: 'USR-20',
      })
    );
    await assertSucceeds(
      updateDoc(doc(admDb, 'qc_quarantine', 'QC-001'), {
        notes: 'Aprobado tras re-inspección',
      })
    );

    // Immutable id on update and base granular validation on create
    await assertFails(
      updateDoc(doc(admDb, 'qc_quarantine', 'QC-001'), {
        id: 'QC-OTHER',
      })
    );
    await assertFails(
      setDoc(doc(admDb, 'qc_quarantine', 'QC-002'), {
        id: 'QC-MISMATCH',
        status: 'quarantined',
      })
    );

    // Delete is strictly forbidden even for admin_sistemas
    await assertFails(deleteDoc(doc(admDb, 'qc_quarantine', 'QC-001')));
    await assertFails(deleteDoc(doc(mgrDb, 'qc_quarantine', 'QC-001')));

    // Unauthenticated user is rejected
    await assertFails(getDoc(doc(unauthDb, 'qc_quarantine', 'QC-001')));
    await assertFails(
      setDoc(doc(unauthDb, 'qc_quarantine', 'QC-003'), {
        id: 'QC-003',
        status: 'quarantined',
      })
    );

    // Authenticated user without authorized role (e.g., contador_externo) is rejected
    await assertFails(getDoc(doc(accountantDb, 'qc_quarantine', 'QC-001')));
    await assertFails(
      setDoc(doc(accountantDb, 'qc_quarantine', 'QC-004'), {
        id: 'QC-004',
        status: 'quarantined',
      })
    );
    await assertFails(
      updateDoc(doc(accountantDb, 'qc_quarantine', 'QC-001'), {
        status: 'rejected',
      })
    );
  });

  it('enforces F6-6A-03 EAM/Operations/Metrology/Fleet rules (work_orders SoD, EN 12927, metrology, fleet)', async () => {
    const techDb = techContext().firestore();
    const mgrDb = managerContext().firestore();
    const admDb = adminContext().firestore();
    const hseqDb = testEnv
      .authenticatedContext('auth-hseq-f6', {
        email: 'hseq-f6@inteckno.com',
        email_verified: true,
        role: 'hseq',
        active: true,
        erpUserId: 'USR-20',
      })
      .firestore();
    const accountantDb = testEnv
      .authenticatedContext('auth-acc-f6', {
        email: 'acc-f6@inteckno.com',
        email_verified: true,
        role: 'contador_externo',
        active: true,
        erpUserId: 'USR-30',
      })
      .firestore();

    // 1. work_orders: status validation, editable window, SoD on closure, delete: false
    await assertFails(
      setDoc(doc(techDb, 'work_orders', 'WO-BAD-STATUS'), {
        id: 'WO-BAD-STATUS',
        status: 'invalido',
        createdByUserId: 'USR-10',
      })
    );
    await assertSucceeds(
      setDoc(doc(techDb, 'work_orders', 'WO-001'), {
        id: 'WO-001',
        title: 'Inspección polea motriz',
        status: 'abierta',
        createdByUserId: 'USR-10',
      })
    );
    // Creator can transition to en_ejecucion and edit while open/in_execution
    await assertSucceeds(
      updateDoc(doc(techDb, 'work_orders', 'WO-001'), {
        status: 'en_ejecucion',
      })
    );
    // SoD: non-admin creator cannot close their own work order
    await assertFails(
      updateDoc(doc(techDb, 'work_orders', 'WO-001'), {
        status: 'cerrada',
      })
    );
    // Another authorized user (manager) can close it
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'work_orders', 'WO-001'), {
        status: 'cerrada',
      })
    );
    // Once cerrada, nobody (even admin) can edit it, and delete is forbidden
    await assertFails(
      updateDoc(doc(admDb, 'work_orders', 'WO-001'), {
        title: 'Cambio post-cierre',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'work_orders', 'WO-001')));

    // Admin can close even their own created work order
    await assertSucceeds(
      setDoc(doc(admDb, 'work_orders', 'WO-002'), {
        id: 'WO-002',
        title: 'OT Admin',
        status: 'abierta',
        createdByUserId: 'USR-01',
      })
    );
    await assertSucceeds(
      updateDoc(doc(admDb, 'work_orders', 'WO-002'), {
        status: 'cerrada',
      })
    );

    // 2. cable_inspections: EN 12927 normative fields & delete: false even for admin
    await assertFails(
      setDoc(doc(techDb, 'cable_inspections', 'CBL-NO-REEL'), {
        id: 'CBL-NO-REEL',
        reelCode: '',
        lmaPct: 1.2,
        discardVerdict: 'APTO',
      })
    );
    await assertFails(
      setDoc(doc(techDb, 'cable_inspections', 'CBL-NEG-LMA'), {
        id: 'CBL-NEG-LMA',
        reelCode: 'REEL-10',
        lmaPct: -0.5,
        discardVerdict: 'APTO',
      })
    );
    await assertFails(
      setDoc(doc(techDb, 'cable_inspections', 'CBL-BAD-VERDICT'), {
        id: 'CBL-BAD-VERDICT',
        reelCode: 'REEL-10',
        lmaPct: 2.0,
        discardVerdict: 'INVALIDO',
      })
    );
    await assertSucceeds(
      setDoc(doc(hseqDb, 'cable_inspections', 'CBL-VALID-01'), {
        id: 'CBL-VALID-01',
        reelCode: 'REEL-10',
        lmaPct: 3.1,
        discardVerdict: 'OBSERVACION',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'cable_inspections', 'CBL-VALID-01')));

    // 3. metrology_calibrations: serial, validUntil, asFoundStatus & delete: false
    await assertFails(
      setDoc(doc(hseqDb, 'metrology_calibrations', 'CAL-BAD-STATUS'), {
        id: 'CAL-BAD-STATUS',
        serial: 'SN-1234',
        validUntil: '2027-11-26',
        asFoundStatus: 'desconocido',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'metrology_calibrations', 'CAL-NO-SERIAL'), {
        id: 'CAL-NO-SERIAL',
        serial: '',
        validUntil: '2027-11-26',
        asFoundStatus: 'en_tolerancia',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'metrology_calibrations', 'CAL-NO-VALID-UNTIL'), {
        id: 'CAL-NO-VALID-UNTIL',
        serial: 'SN-1234',
        validUntil: '',
        asFoundStatus: 'en_tolerancia',
      })
    );
    await assertSucceeds(
      setDoc(doc(hseqDb, 'metrology_calibrations', 'CAL-001'), {
        id: 'CAL-001',
        serial: 'SN-1234',
        validUntil: '2027-11-26',
        asFoundStatus: 'en_tolerancia',
      })
    );
    await assertSucceeds(
      updateDoc(doc(techDb, 'metrology_calibrations', 'CAL-001'), {
        asFoundStatus: 'fuera_tolerancia',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'metrology_calibrations', 'CAL-001')));

    // 4. fleet_vehicles: operations/admin create & update, authenticated read, delete only admin
    await assertFails(
      setDoc(doc(accountantDb, 'fleet_vehicles', 'VEH-001'), {
        id: 'VEH-001',
        plate: 'ABC-123',
      })
    );
    await assertSucceeds(
      setDoc(doc(techDb, 'fleet_vehicles', 'VEH-001'), {
        id: 'VEH-001',
        plate: 'ABC-123',
      })
    );
    await assertSucceeds(getDoc(doc(accountantDb, 'fleet_vehicles', 'VEH-001')));
    await assertSucceeds(
      updateDoc(doc(techDb, 'fleet_vehicles', 'VEH-001'), {
        odometerKm: 45200,
      })
    );
    await assertFails(deleteDoc(doc(techDb, 'fleet_vehicles', 'VEH-001')));
    await assertFails(deleteDoc(doc(mgrDb, 'fleet_vehicles', 'VEH-001')));
    await assertSucceeds(deleteDoc(doc(admDb, 'fleet_vehicles', 'VEH-001')));

    // 5. fleet_logs: operations/admin create & update, authenticated read, delete: false even admin
    await assertFails(
      setDoc(doc(accountantDb, 'fleet_logs', 'FLOG-001'), {
        id: 'FLOG-001',
        vehicleId: 'VEH-001',
      })
    );
    await assertSucceeds(
      setDoc(doc(techDb, 'fleet_logs', 'FLOG-001'), {
        id: 'FLOG-001',
        vehicleId: 'VEH-001',
        notes: 'Inspección preoperacional',
      })
    );
    await assertSucceeds(getDoc(doc(accountantDb, 'fleet_logs', 'FLOG-001')));
    await assertSucceeds(
      updateDoc(doc(admDb, 'fleet_logs', 'FLOG-001'), {
        notes: 'Verificado',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'fleet_logs', 'FLOG-001')));
  });

  it('enforces F7-7A-02 HSEQ rules (medical_aptitudes Ley 1581, work_permits wind & SoD, non_conformities SoD & metrology compatibility)', async () => {
    const techDb = techContext('auth-tech-f7', 'USR-10', 'tech1@inteckno.com').firestore();
    const otherTechDb = techContext('auth-tech-f7-2', 'USR-11', 'tech2@inteckno.com').firestore();
    const mgrDb = managerContext('auth-mgr-f7', 'USR-05', 'mgr1@inteckno.com').firestore();
    const admDb = adminContext('auth-adm-f7', 'USR-01', 'admin1@inteckno.com').firestore();
    const hseqDb = testEnv
      .authenticatedContext('auth-hseq-f7', {
        email: 'hseq-f7@inteckno.com',
        email_verified: true,
        role: 'hseq',
        active: true,
        erpUserId: 'USR-20',
      })
      .firestore();
    const hrDb = testEnv
      .authenticatedContext('auth-hr-f7', {
        email: 'hr-f7@inteckno.com',
        email_verified: true,
        role: 'coord_talento_humano',
        active: true,
        erpUserId: 'USR-21',
      })
      .firestore();

    // 1. medical_aptitudes: Ley 1581 clinical fields blocked, restricted read, valid creation
    await assertFails(
      setDoc(doc(hseqDb, 'medical_aptitudes', 'MED-DIAG'), {
        id: 'MED-DIAG',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO',
        diagnosis: 'Lumbalgia crónica',
      })
    );
    await assertFails(
      setDoc(doc(hrDb, 'medical_aptitudes', 'MED-HIST'), {
        id: 'MED-HIST',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO',
        clinicalHistory: 'HC-9988',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'medical_aptitudes', 'MED-CIE10'), {
        id: 'MED-CIE10',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO',
        cie10: 'M54.5',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'medical_aptitudes', 'MED-PATH'), {
        id: 'MED-PATH',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO',
        pathology: 'Hernia discal',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'medical_aptitudes', 'MED-BAD-CONCEPT'), {
        id: 'MED-BAD-CONCEPT',
        employeeId: 'USR-10',
        aptitudeConcept: 'INCAPACITADO',
      })
    );
    // Tech cannot create medical aptitude
    await assertFails(
      setDoc(doc(techDb, 'medical_aptitudes', 'MED-TECH'), {
        id: 'MED-TECH',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO',
      })
    );
    // Valid creation by HSEQ
    await assertSucceeds(
      setDoc(doc(hseqDb, 'medical_aptitudes', 'MED-001'), {
        id: 'MED-001',
        employeeId: 'USR-10',
        aptitudeConcept: 'APTO_CON_RESTRICCIONES',
        restrictions: 'Sin carga > 20kg',
      })
    );
    // Restricted read: self employee (USR-10), HR, HSEQ, Admin can read; another tech (USR-11) or manager cannot
    await assertSucceeds(getDoc(doc(techDb, 'medical_aptitudes', 'MED-001')));
    await assertSucceeds(getDoc(doc(hrDb, 'medical_aptitudes', 'MED-001')));
    await assertSucceeds(getDoc(doc(hseqDb, 'medical_aptitudes', 'MED-001')));
    await assertFails(getDoc(doc(otherTechDb, 'medical_aptitudes', 'MED-001')));
    await assertFails(getDoc(doc(mgrDb, 'medical_aptitudes', 'MED-001')));
    await assertFails(deleteDoc(doc(admDb, 'medical_aptitudes', 'MED-001')));

    // 2. work_permits: wind >= 40 blocked when activo, SoD executorId == coordinatorId blocked
    await assertFails(
      setDoc(doc(hseqDb, 'work_permits', 'WP-HIGH-WIND'), {
        id: 'WP-HIGH-WIND',
        status: 'activo',
        windKmh: 40,
        executorId: 'USR-10',
        coordinatorId: 'USR-20',
      })
    );
    await assertFails(
      setDoc(doc(hseqDb, 'work_permits', 'WP-SOD'), {
        id: 'WP-SOD',
        status: 'activo',
        windKmh: 20,
        executorId: 'USR-10',
        coordinatorId: 'USR-10',
      })
    );
    await assertSucceeds(
      setDoc(doc(hseqDb, 'work_permits', 'WP-001'), {
        id: 'WP-001',
        status: 'activo',
        windKmh: 28,
        executorId: 'USR-10',
        coordinatorId: 'USR-20',
      })
    );
    await assertFails(
      updateDoc(doc(hseqDb, 'work_permits', 'WP-001'), {
        windKmh: 45,
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'work_permits', 'WP-001')));

    // 3. non_conformities: SoD on closure & full compatibility with EamMetrologyTab automatic NC (nc-7152)
    await assertSucceeds(
      setDoc(doc(techDb, 'non_conformities', 'nc-7152'), {
        id: 'nc-7152',
        title: 'Equipo fuera de tolerancia en calibración',
        severity: 'A_bloquea_entrega',
        capaAction: 'Retirar de servicio y recalibrar',
        closed: false,
        sourceInstrumentId: 'INST-7152',
      })
    );
    await assertSucceeds(
      setDoc(doc(techDb, 'non_conformities', 'NC-002'), {
        id: 'NC-002',
        title: 'Falta línea de vida certificada',
        status: 'abierta',
        closed: false,
        openedBy: 'USR-10',
      })
    );
    // SoD: non-admin opener cannot close their own NC
    await assertFails(
      updateDoc(doc(techDb, 'non_conformities', 'NC-002'), {
        status: 'cerrada',
        closed: true,
        verifiedBy: 'USR-10',
      })
    );
    // Different verifier (HSEQ) can close it
    await assertSucceeds(
      updateDoc(doc(hseqDb, 'non_conformities', 'NC-002'), {
        status: 'cerrada',
        closed: true,
        verifiedBy: 'USR-20',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'non_conformities', 'NC-002')));

    // 4. New HSEQ collections smoke check (hseq_incidents, hseq_audits, ipervr_matrices, worker_sizing_profiles)
    await assertSucceeds(
      setDoc(doc(hseqDb, 'hseq_incidents', 'INC-001'), {
        id: 'INC-001',
        title: 'Casi accidente en torre 3',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'hseq_incidents', 'INC-001')));
    await assertSucceeds(
      setDoc(doc(hseqDb, 'ipervr_matrices', 'IPERVR-001'), {
        id: 'IPERVR-001',
        process: 'Izaje de cable',
      })
    );
    await assertSucceeds(
      setDoc(doc(hrDb, 'worker_sizing_profiles', 'SIZE-001'), {
        id: 'SIZE-001',
        employeeId: 'USR-10',
      })
    );
  });

  it('enforces Fase 8 accounting, closed period, immutability, and SoD rules (F8A-04)', async () => {
    const fin1Db = testEnv
      .authenticatedContext('auth-fin-1', {
        email: 'fin1@inteckno.com',
        email_verified: true,
        role: 'contador_externo',
        active: true,
        erpUserId: 'USR-FIN-1',
      })
      .firestore();
    const fin2Db = testEnv
      .authenticatedContext('auth-fin-2', {
        email: 'fin2@inteckno.com',
        email_verified: true,
        role: 'coord_administrativo',
        active: true,
        erpUserId: 'USR-FIN-2',
      })
      .firestore();
    const mgrDb = managerContext().firestore();
    const admDb = adminContext().firestore();

    // 1. Open period allows balanced journal_entries, rejects unbalanced or zero/negative
    await assertSucceeds(
      setDoc(doc(fin1Db, 'accounting_periods', '2026-11'), {
        id: '2026-11',
        status: 'abierto',
      })
    );
    await assertFails(
      setDoc(doc(fin1Db, 'journal_entries', 'JE-UNBALANCED'), {
        id: 'JE-UNBALANCED',
        periodKey: '2026-11',
        totalDebitCOP: 500000,
        totalCreditCOP: 400000,
      })
    );
    await assertFails(
      setDoc(doc(fin1Db, 'journal_entries', 'JE-ZERO'), {
        id: 'JE-ZERO',
        periodKey: '2026-11',
        totalDebitCOP: 0,
        totalCreditCOP: 0,
      })
    );
    await assertSucceeds(
      setDoc(doc(fin1Db, 'journal_entries', 'JE-001'), {
        id: 'JE-001',
        periodKey: '2026-11',
        totalDebitCOP: 500000,
        totalCreditCOP: 500000,
      })
    );

    // 2. journal_entries is strictly immutable (update and delete rejected even for admin)
    await assertFails(
      updateDoc(doc(admDb, 'journal_entries', 'JE-001'), {
        totalDebitCOP: 600000,
        totalCreditCOP: 600000,
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'journal_entries', 'JE-001')));

    // 3. Closed period blocks journal_entries and optional period-aware financial documents
    await assertSucceeds(
      setDoc(doc(fin1Db, 'accounting_periods', '2026-10'), {
        id: '2026-10',
        status: 'cerrado',
      })
    );
    await assertFails(
      setDoc(doc(fin1Db, 'journal_entries', 'JE-CLOSED'), {
        id: 'JE-CLOSED',
        periodKey: '2026-10',
        totalDebitCOP: 100000,
        totalCreditCOP: 100000,
      })
    );
    await assertFails(
      setDoc(doc(fin1Db, 'dian_invoices', 'INV-CLOSED'), {
        id: 'INV-CLOSED',
        number: 'FE-999',
        customerNit: '900123456',
        customerName: 'Cliente Prueba',
        dianStatus: 'aprobado',
        total: 1000000,
        periodKey: '2026-10',
      })
    );
    await assertFails(
      setDoc(doc(fin1Db, 'expenses', 'EXP-CLOSED'), {
        id: 'EXP-CLOSED',
        userId: 'USR-FIN-1',
        amount: 50000,
        currency: 'COP',
        status: 'pending',
        category: 'Viáticos',
        date: '2026-10-15',
      })
    );

    // 4. SoD on payment_orders: creator cannot update/approve own order, another financial/manager can
    await assertSucceeds(
      setDoc(doc(fin1Db, 'payment_orders', 'PO-PAY-001'), {
        id: 'PO-PAY-001',
        createdBy: 'USR-FIN-1',
        amountCOP: 250000,
        status: 'pending',
      })
    );
    await assertFails(
      updateDoc(doc(fin1Db, 'payment_orders', 'PO-PAY-001'), {
        status: 'approved',
        approvedBy: 'USR-FIN-1',
      })
    );
    await assertSucceeds(
      updateDoc(doc(fin2Db, 'payment_orders', 'PO-PAY-001'), {
        status: 'approved',
        approvedBy: 'USR-FIN-2',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'payment_orders', 'PO-PAY-001')));

    // 5. SoD on expenses: financial/manager cannot self-approve own expense, another financial/manager can
    await assertSucceeds(
      setDoc(doc(fin1Db, 'expenses', 'EXP-SOD-001'), {
        id: 'EXP-SOD-001',
        userId: 'USR-FIN-1',
        amount: 120000,
        currency: 'COP',
        status: 'pending',
        category: 'Transporte',
        date: '2026-11-20',
      })
    );
    await assertFails(
      updateDoc(doc(fin1Db, 'expenses', 'EXP-SOD-001'), {
        status: 'approved',
        approvedBy: 'USR-FIN-1',
      })
    );
    await assertSucceeds(
      updateDoc(doc(mgrDb, 'expenses', 'EXP-SOD-001'), {
        status: 'approved',
        approvedBy: 'USR-05',
      })
    );
  });

  it('enforces Fase 9A (F9A-3) HR, Payroll, SoD, and DIAN Payroll rules', async () => {
    const techDb = techContext('auth-tech-f9', 'USR-10', 'tech1@inteckno.com').firestore();
    const mgrDb = managerContext('auth-mgr-f9', 'USR-05', 'mgr1@inteckno.com').firestore();
    const admDb = adminContext('auth-adm-f9', 'USR-01', 'admin1@inteckno.com').firestore();
    const hrDb = testEnv
      .authenticatedContext('auth-hr-f9', {
        email: 'hr-f9@inteckno.com',
        email_verified: true,
        role: 'coord_talento_humano',
        active: true,
        erpUserId: 'USR-21',
      })
      .firestore();
    const finDb = testEnv
      .authenticatedContext('auth-fin-f9', {
        email: 'fin-f9@inteckno.com',
        email_verified: true,
        role: 'contador_externo',
        active: true,
        erpUserId: 'USR-30',
      })
      .firestore();
    const hseqDb = testEnv
      .authenticatedContext('auth-hseq-f9', {
        email: 'hseq-f9@inteckno.com',
        email_verified: true,
        role: 'hseq',
        active: true,
        erpUserId: 'USR-20',
      })
      .firestore();
    const hrSelfTechDb = testEnv
      .authenticatedContext('auth-hr-self-f9', {
        email: 'tech1@inteckno.com',
        email_verified: true,
        role: 'coord_talento_humano',
        active: true,
        erpUserId: 'USR-10',
      })
      .firestore();

    // 1. employees: HR/Admin create & update; Manager denied; Financial can read
    await assertFails(
      setDoc(doc(mgrDb, 'employees', 'EMP-F9-1'), {
        id: 'EMP-F9-1',
        name: 'Empleado Prueba',
        baseSalaryCOP: 4000000,
      })
    );
    await assertSucceeds(
      setDoc(doc(hrDb, 'employees', 'EMP-F9-1'), {
        id: 'EMP-F9-1',
        name: 'Empleado Prueba',
        userId: 'USR-10',
        baseSalaryCOP: 4000000,
      })
    );
    await assertSucceeds(getDoc(doc(finDb, 'employees', 'EMP-F9-1')));
    await assertSucceeds(getDoc(doc(techDb, 'employees', 'EMP-F9-1')));

    // 2. novelties: SoD on approval
    await assertSucceeds(
      setDoc(doc(techDb, 'novelties', 'NOV-F9-1'), {
        id: 'NOV-F9-1',
        employeeId: 'EMP-F9-1',
        userId: 'USR-10',
        type: 'incapacidad',
        status: 'solicitada',
      })
    );
    await assertFails(
      updateDoc(doc(hrSelfTechDb, 'novelties', 'NOV-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-10',
      })
    );
    await assertFails(
      updateDoc(doc(hrDb, 'novelties', 'NOV-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-10',
      })
    );
    await assertSucceeds(
      updateDoc(doc(hrDb, 'novelties', 'NOV-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-21',
      })
    );

    // 3. dian_payroll: HSEQ denied read; Financial/HR/Admin allowed; delete denied
    await assertSucceeds(
      setDoc(doc(hrDb, 'dian_payroll', 'DIAN-PAY-F9-1'), {
        id: 'DIAN-PAY-F9-1',
        consecutive: 1,
        employeeId: 'EMP-F9-1',
        employeeName: 'Empleado Prueba',
        totalAccrued: 4000000,
        totalDeductions: 320000,
        netPaid: 3680000,
        dianStatus: 'pendiente',
      })
    );
    await assertFails(getDoc(doc(hseqDb, 'dian_payroll', 'DIAN-PAY-F9-1')));
    await assertSucceeds(getDoc(doc(finDb, 'dian_payroll', 'DIAN-PAY-F9-1')));
    await assertSucceeds(getDoc(doc(hrDb, 'dian_payroll', 'DIAN-PAY-F9-1')));
    await assertFails(deleteDoc(doc(admDb, 'dian_payroll', 'DIAN-PAY-F9-1')));

    // 4. vacation_requests: SoD on approval
    await assertSucceeds(
      setDoc(doc(techDb, 'vacation_requests', 'VAC-F9-1'), {
        id: 'VAC-F9-1',
        employeeId: 'EMP-F9-1',
        userId: 'USR-10',
        status: 'solicitada',
      })
    );
    await assertFails(
      updateDoc(doc(hrSelfTechDb, 'vacation_requests', 'VAC-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-10',
      })
    );
    await assertFails(
      updateDoc(doc(hrDb, 'vacation_requests', 'VAC-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-10',
      })
    );
    await assertSucceeds(
      updateDoc(doc(hrDb, 'vacation_requests', 'VAC-F9-1'), {
        status: 'aprobada',
        approvedByUserId: 'USR-21',
      })
    );

    // 5. payroll_runs: HR/Financial/Admin read/create/update; others denied; delete: false
    await assertFails(
      setDoc(doc(mgrDb, 'payroll_runs', 'PRUN-F9-1'), {
        id: 'PRUN-F9-1',
        period: '2026-11',
      })
    );
    await assertSucceeds(
      setDoc(doc(hrDb, 'payroll_runs', 'PRUN-F9-1'), {
        id: 'PRUN-F9-1',
        period: '2026-11',
      })
    );
    await assertFails(getDoc(doc(techDb, 'payroll_runs', 'PRUN-F9-1')));
    await assertSucceeds(getDoc(doc(finDb, 'payroll_runs', 'PRUN-F9-1')));
    await assertSucceeds(
      updateDoc(doc(finDb, 'payroll_runs', 'PRUN-F9-1'), {
        status: 'calculada',
      })
    );
    await assertFails(deleteDoc(doc(admDb, 'payroll_runs', 'PRUN-F9-1')));

    // 6. contract_settlements: HR/Financial/Admin read/create/update; others denied; delete: false
    await assertFails(
      setDoc(doc(hseqDb, 'contract_settlements', 'SET-F9-1'), {
        id: 'SET-F9-1',
        employeeId: 'EMP-F9-1',
      })
    );
    await assertSucceeds(
      setDoc(doc(hrDb, 'contract_settlements', 'SET-F9-1'), {
        id: 'SET-F9-1',
        employeeId: 'EMP-F9-1',
      })
    );
    await assertFails(getDoc(doc(mgrDb, 'contract_settlements', 'SET-F9-1')));
    await assertSucceeds(getDoc(doc(finDb, 'contract_settlements', 'SET-F9-1')));
    await assertFails(deleteDoc(doc(admDb, 'contract_settlements', 'SET-F9-1')));

    // 7. international_assignments: HR/Financial/Admin read/write; others denied
    await assertFails(
      setDoc(doc(mgrDb, 'international_assignments', 'INT-F9-1'), {
        id: 'INT-F9-1',
        employeeId: 'EMP-F9-1',
        country: 'PE',
      })
    );
    await assertSucceeds(
      setDoc(doc(hrDb, 'international_assignments', 'INT-F9-1'), {
        id: 'INT-F9-1',
        employeeId: 'EMP-F9-1',
        country: 'PE',
      })
    );
    await assertFails(getDoc(doc(techDb, 'international_assignments', 'INT-F9-1')));
    await assertSucceeds(getDoc(doc(finDb, 'international_assignments', 'INT-F9-1')));
    await assertSucceeds(
      updateDoc(doc(finDb, 'international_assignments', 'INT-F9-1'), {
        country: 'CL',
      })
    );
    await assertFails(deleteDoc(doc(mgrDb, 'international_assignments', 'INT-F9-1')));
    await assertSucceeds(deleteDoc(doc(hrDb, 'international_assignments', 'INT-F9-1')));
  });
});
