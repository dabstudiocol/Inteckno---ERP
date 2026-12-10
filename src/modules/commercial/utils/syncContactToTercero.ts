export interface SyncContactToTerceroParams {
  clientId?: string;
  clientName: string;
  clientNit?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  country?: string;
  cableType?: string;
  partners: any[];
  createPartner: (partner: any) => any;
  updatePartner: (id: string, data: Record<string, any>) => void;
}

/**
 * Sincroniza el contacto principal del cliente en `COLECCIONES_V3.terceros/{terceroId}`.
 * Si el cliente no existe en `terceros`, crea su ficha maestra `TER-...` automáticamente.
 */
export function syncContactToTercero({
  clientId,
  clientName,
  clientNit,
  contactName,
  contactPhone,
  contactEmail,
  country,
  cableType,
  partners,
  createPartner,
  updatePartner,
}: SyncContactToTerceroParams): string | null {
  const trimmedName = (clientName || '').trim();
  const trimmedContact = (contactName || '').trim();
  const trimmedPhone = (contactPhone || '').trim();
  const trimmedEmail = (contactEmail || '').trim();

  if (!trimmedName || (!trimmedContact && !trimmedPhone && !trimmedEmail)) {
    return null;
  }

  const cleanNit = (clientNit || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const cleanName = trimmedName.toLowerCase();
  const cleanEmail = trimmedEmail.toLowerCase();

  const existing = partners.find(
    (p) =>
      (clientId && p.id === clientId) ||
      (cleanNit && (p.taxId || p.nit) && String(p.taxId || p.nit).replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === cleanNit) ||
      (cleanEmail && String(p.correo || p.contactoCorreo || p.email || '').trim().toLowerCase() === cleanEmail) ||
      String(p.nombre || p.razonSocial || p.name || '').trim().toLowerCase() === cleanName
  );

  const contactEntry = {
    nombre: trimmedContact || trimmedName,
    cargo: 'Contacto Principal',
    telefono: trimmedPhone,
    correo: trimmedEmail,
    esPrincipal: true,
    actualizadoEn: new Date().toISOString(),
  };

  if (existing) {
    const prevContactos: any[] = Array.isArray((existing as any).contactos) ? (existing as any).contactos : [];
    const matchIdx = prevContactos.findIndex(
      (c) =>
        (trimmedEmail && (c.correo || c.email || '').toLowerCase() === trimmedEmail.toLowerCase()) ||
        (trimmedContact && (c.nombre || c.name || '').toLowerCase() === trimmedContact.toLowerCase())
    );
    const nextContactos = [...prevContactos];
    if (matchIdx >= 0) {
      nextContactos[matchIdx] = { ...nextContactos[matchIdx], ...contactEntry };
    } else {
      nextContactos.push(contactEntry);
    }

    updatePartner(existing.id, {
      contact: trimmedContact || existing.contact,
      phone: trimmedPhone || existing.phone,
      email: trimmedEmail || existing.email,
      ...(clientNit && !existing.taxId ? { taxId: clientNit } : {}),
      contactos: nextContactos,
      actualizadoEn: new Date().toISOString(),
    } as any);
    return existing.id;
  }

  const newTerceroId = `TER-${Date.now()}`;
  createPartner({
    id: newTerceroId,
    name: trimmedName,
    taxId: clientNit || '',
    type: 'client',
    country: country || 'Colombia',
    cableType: cableType || '',
    contact: trimmedContact || trimmedName,
    phone: trimmedPhone,
    email: trimmedEmail,
    contactos: [contactEntry],
    status: 'active',
  });
  return newTerceroId;
}
