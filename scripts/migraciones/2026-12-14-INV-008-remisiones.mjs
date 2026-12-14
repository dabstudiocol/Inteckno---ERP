#!/usr/bin/env node
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const isExecute = process.argv.includes('--execute');
const isDryRun = !isExecute;

initializeApp({ credential: applicationDefault(), projectId: 'inteckno-erp' });
const db = getFirestore();

async function run() {
  const snap = await db.collection('remisiones').get();
  let pendientes = 0;
  for (const docSnap of snap.docs) {
    const raw = docSnap.data();
    if ('numeroRemision' in raw && !('remissionNumber' in raw)) continue;
    pendientes++;
    const payload = {
      id: raw.id || docSnap.id,
      numeroRemision: raw.numeroRemision || raw.remissionNumber || '',
      tipo: raw.tipo || raw.type || 'herramienta_equipo',
      estado: raw.estado || raw.status || 'en_campo',
      fechaSalida: raw.fechaSalida || raw.departureDate || '',
      ...(raw.fechaRetornoEsperada || raw.expectedReturnDate ? { fechaRetornoEsperada: raw.fechaRetornoEsperada || raw.expectedReturnDate } : {}),
      proyectoId: raw.proyectoId || raw.projectId || '',
      proyectoCodigo: raw.proyectoCodigo || raw.projectCode || '',
      ...(raw.itemCodigo || raw.itemCode ? { itemCodigo: raw.itemCodigo || raw.itemCode } : {}),
      responsableId: raw.responsableId || raw.responsibleTechnicianId || '',
      responsableNombre: raw.responsableNombre || raw.responsibleTechnicianName || '',
      ...(raw.notas || raw.notes ? { notas: raw.notas || raw.notes } : {}),
      ...(raw.firmaEntregaUrl || raw.recipientSignatureUrl ? { firmaEntregaUrl: raw.firmaEntregaUrl || raw.recipientSignatureUrl } : {}),
      ...(raw.firmaEntregaNombre || raw.recipientSignerName ? { firmaEntregaNombre: raw.firmaEntregaNombre || raw.recipientSignerName } : {}),
      ...(raw.firmaEntregaDocumento || raw.recipientSignerDoc ? { firmaEntregaDocumento: raw.firmaEntregaDocumento || raw.recipientSignerDoc } : {}),
      ...(raw.firmaEntregaFecha || raw.recipientSignedAt ? { firmaEntregaFecha: raw.firmaEntregaFecha || raw.recipientSignedAt } : {}),
      ...(raw.firmaRetornoUrl || raw.returnSignatureUrl ? { firmaRetornoUrl: raw.firmaRetornoUrl || raw.returnSignatureUrl } : {}),
      ...(raw.firmaRetornoNombre || raw.returnSignerName ? { firmaRetornoNombre: raw.firmaRetornoNombre || raw.returnSignerName } : {}),
      ...(raw.firmaRetornoDocumento || raw.returnSignerDoc ? { firmaRetornoDocumento: raw.firmaRetornoDocumento || raw.returnSignerDoc } : {}),
      ...(raw.firmaRetornoFecha || raw.returnSignedAt ? { firmaRetornoFecha: raw.firmaRetornoFecha || raw.returnSignedAt } : {}),
      valorConsumidoTotalCOP: Number(raw.valorConsumidoTotalCOP ?? raw.totalConsumedValueCOP ?? 0),
      items: Array.isArray(raw.items) ? raw.items : [],
      creadoEn: raw.creadoEn || raw.createdAt || new Date().toISOString(),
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
