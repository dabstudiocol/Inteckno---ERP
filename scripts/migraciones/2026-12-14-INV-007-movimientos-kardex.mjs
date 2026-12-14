#!/usr/bin/env node
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const isExecute = process.argv.includes('--execute');
const isDryRun = !isExecute;

initializeApp({ credential: applicationDefault(), projectId: 'inteckno-erp' });
const db = getFirestore();

async function run() {
  const snap = await db.collection('movimientos_kardex').get();
  let pendientes = 0;
  for (const docSnap of snap.docs) {
    const raw = docSnap.data();
    if ('motivo' in raw && !('reason' in raw)) continue;
    pendientes++;
    const payload = {
      id: raw.id || docSnap.id,
      fecha: raw.fecha || raw.timestamp || raw._recordedAt || new Date().toISOString(),
      productoId: raw.productoId || raw.productId || '',
      productoNombre: raw.productoNombre || raw.productName || '',
      productoSku: raw.productoSku || raw.productSku || raw.sku || '',
      variacion: Number(raw.variacion ?? raw.delta ?? raw.cantidad ?? 0),
      stockAnterior: Number(raw.stockAnterior ?? raw.previousStock ?? 0),
      stockNuevo: Number(raw.stockNuevo ?? raw.newStock ?? 0),
      motivo: raw.motivo || raw.reason || '',
      origen: raw.origen || raw.source || 'manual',
      usuarioId: raw.usuarioId || raw.userId || '',
      usuarioNombre: raw.usuarioNombre || raw.userName || '',
      ...(raw.proyectoCodigo || raw.projectCode ? { proyectoCodigo: raw.proyectoCodigo || raw.projectCode } : {}),
      actualizadoEn: new Date().toISOString(),
    };
    if (isDryRun) {
      console.log(`[DRY-RUN] ${docSnap.id}:`, JSON.stringify(payload));
    } else {
      await docSnap.ref.set(payload);
      console.log(`[MIGRADO] ${docSnap.id}`);
    }
  }
  console.log(`Total documentos revisados: ${snap.size}, pendientes de normalizar: ${pendientes}, modo: ${isDryRun ? 'dry-run' : 'execute'}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
