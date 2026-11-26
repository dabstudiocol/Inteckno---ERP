import * as admin from 'firebase-admin';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const COLLECTION_MIGRATION_PAIRS: ReadonlyArray<[string, string]> = [
  ['bodegas', 'warehouses'],
  ['saldos_bodega', 'stock_balances'],
  ['traslados_bodega', 'warehouse_transfers'],
  ['importaciones_oem', 'import_shipments'],
  ['evaluaciones_proveedores', 'supplier_evaluations'],
  ['anticipos_viaje', 'travel_advances'],
  ['cajas_menores', 'petty_cash_funds'],
  ['notas_credito_debito', 'credit_debit_notes'],
  ['certificaciones_personal', 'worker_certifications'],
  ['solicitudes_vacaciones', 'vacation_requests'],
  ['entregas_dotacion_epp', 'ppe_deliveries'],
  ['residuos_respel', 'respel_records'],
  ['gestores_ambientales', 'environmental_managers'],
  ['permisos_trabajo', 'work_permits'],
  ['no_conformidades', 'non_conformities'],
  ['activos_stc', 'assets'],
  ['calibraciones_metrologia', 'metrology_calibrations'],
  ['ordenes_manufactura_eto', 'manufacturing_orders'],
  ['stc_projects', 'projects'],
  ['clients', 'clients_suppliers'],
  ['inventory', 'erp_products'],
];

async function migrateBilingualCollections(): Promise<void> {
  const db = admin.firestore();
  const now = new Date().toISOString();
  const report: Record<string, { sourceCount: number; migrated: number; skippedNewerTarget: number }> = {};

  for (const [sourceCol, targetCol] of COLLECTION_MIGRATION_PAIRS) {
    const srcSnap = await db.collection(sourceCol).get();
    let migrated = 0;
    let skippedNewerTarget = 0;

    for (const srcDoc of srcSnap.docs) {
      const srcData = srcDoc.data() || {};
      const targetRef = db.collection(targetCol).doc(srcDoc.id);
      const targetSnap = await targetRef.get();

      if (targetSnap.exists) {
        const targetVer = Number(targetSnap.data()?._version || 0);
        const srcVer = Number(srcData._version || 0);
        if (targetVer >= srcVer && targetVer > 0) {
          skippedNewerTarget += 1;
          continue;
        }
      }

      await targetRef.set(
        {
          ...srcData,
          id: srcData.id || srcDoc.id,
          _version: Math.max(Number(srcData._version || 0), 1),
          _migratedFrom: sourceCol,
          _migratedAt: now,
        },
        { merge: true }
      );
      migrated += 1;
    }

    report[`${sourceCol} -> ${targetCol}`] = {
      sourceCount: srcSnap.size,
      migrated,
      skippedNewerTarget,
    };
  }

  console.log(JSON.stringify({ ok: true, timestamp: now, report }, null, 2));
}

migrateBilingualCollections().catch((err) => {
  console.error('[migrateBilingualCollections] Fatal:', err);
  process.exit(1);
});
