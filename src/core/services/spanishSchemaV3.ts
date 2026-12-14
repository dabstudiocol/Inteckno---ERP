import type { DispatchRemission, InventoryAuditLog, Product, User } from '../../types';

/**
 * Catálogo oficial de colecciones canónicas en español (Esquema V3) — Inteckno S.A.S. ERP
 */
export const COLECCIONES_V3 = {
  colaboradores: 'colaboradores',
  usuarios: 'usuarios',
  rolesPorCorreo: 'roles_por_correo',
  cargos: 'cargos',
  terceros: 'terceros',
  oportunidades: 'oportunidades',
  presupuestosApu: 'presupuestos_apu',
  catalogoMaquinaria: 'catalogo_maquinaria',
  catalogoSubcontratos: 'catalogo_subcontratos',
  propuestasComerciales: 'propuestas_comerciales',
  cotizaciones: 'cotizaciones',
  contratos: 'contratos',
  polizas: 'polizas',
  otrosies: 'otrosies',
  documentosEdms: 'documentos_edms',
  proyectos: 'proyectos',
  registroHoras: 'registro_horas',
  productos: 'productos',
  bodegas: 'bodegas',
  saldosInventario: 'saldos_inventario',
  movimientosKardex: 'movimientos_kardex',
  trasladosBodega: 'traslados_bodega',
  importacionesOem: 'importaciones_oem',
  calibracionesMetrologia: 'calibraciones_metrologia',
  cuarentenaCalidad: 'cuarentena_calidad',
  evaluacionesProveedores: 'evaluaciones_proveedores',
  requisiciones: 'requisiciones',
  ordenesCompra: 'ordenes_compra',
  remisiones: 'remisiones',
  movimientosFinancieros: 'movimientos_financieros',
  activosFijos: 'activos_fijos',
  inspeccionesSst: 'inspecciones_sst',
  tareasPendientes: 'tareas_pendientes',
  configuracionErp: 'configuracion_erp',
  respaldosErp: 'respaldos_erp',
  auditoriaErp: 'auditoria_erp',
} as const;

export const SUBCOLECCIONES_PROYECTO_V3 = {
  partidasCosto: 'partidas_costo',
  otrosies: 'otrosies',
  listaMateriales: 'lista_materiales',
  bitacoraObra: 'bitacora_obra',
} as const;

export interface CatalogoMaquinariaItem {
  id: string;
  nombre: string;
  codigo: string;
  unidad: string;
  valorUnitario: number;
  categoria: string;
  proveedorSugerido?: string;
  notas?: string;
  actualizadoEn: string;
}

export interface CatalogoSubcontratoItem {
  id: string;
  nombre: string;
  codigo: string;
  unidad: string;
  valorUnitario: number;
  categoria: string;
  proveedorSugerido?: string;
  notas?: string;
  actualizadoEn: string;
}

const sanitizeCode = (raw: string | undefined, fallback: string): string => {
  const clean = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || fallback;
};

export const toColaboradorId = (nationalId?: string, seq = 1): string => {
  const digits = String(nationalId || '').replace(/[^0-9A-Za-z]/g, '');
  if (digits) return `COL-${digits}`;
  return `COL-${String(seq).padStart(3, '0')}`;
};

export const toTerceroId = (nit?: string, seq = 1): string => {
  const digits = String(nit || '').replace(/[^0-9A-Za-z]/g, '');
  if (digits) return `TER-${digits}`;
  return `TER-${String(seq).padStart(3, '0')}`;
};

export const toSaldoInventarioId = (bodegaId: string, sku: string): string =>
  `${sanitizeCode(bodegaId, 'BOD-01')}__${sanitizeCode(sku, 'PROD-001')}`;

export const toReadableSeqId = (prefix: string, year: number, seq: number, pad = 3): string =>
  `${prefix}-${year}-${String(seq).padStart(pad, '0')}`;

/**
 * Fuente Única de Verdad (SSOT): combina `usuarios/{uid}` + `colaboradores/{colaboradorId}`
 * para construir el perfil activo en sesión sin duplicar filas en Talento Humano.
 */
export function mergeUsuarioYColaborador(
  usuario: Partial<User> & { colaboradorId?: string; codigoUsuario?: string; correo?: string; rol?: string; rolEtiqueta?: string; estadoCuenta?: string; activo?: boolean },
  colaborador?: Record<string, any> & { fotoUrl?: string; photoUrl?: string; cedula?: string }
): User {
  const pickStr = (...vals: Array<string | undefined | null>): string => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  const name = pickStr(colaborador?.nombre, colaborador?.name, usuario.name, 'Usuario Inteckno');
  const photoUrl = pickStr(colaborador?.fotoUrl, colaborador?.photoUrl, usuario.photoUrl);

  return {
    ...(usuario as User),
    id: pickStr(usuario.id, (usuario as any).uid, colaborador?.usuarioAuthUid, colaborador?.userId, 'USR-001'),
    name,
    email: pickStr(usuario.correo, usuario.email, colaborador?.correo, colaborador?.email).toLowerCase(),
    role: (usuario.rol || usuario.role || 'tecnico_stc') as User['role'],
    roleLabel: pickStr(usuario.rolEtiqueta, usuario.roleLabel, colaborador?.cargo, colaborador?.position, String(usuario.rol || usuario.role || 'Colaborador Inteckno')),
    position: pickStr(colaborador?.cargo, colaborador?.position, usuario.position),
    department: pickStr(colaborador?.area, colaborador?.department, usuario.department, 'Operaciones'),
    phone: pickStr(colaborador?.telefono, colaborador?.phone, usuario.phone),
    photoUrl: photoUrl || undefined,
    avatar: pickStr(usuario.avatar, name.slice(0, 2).toUpperCase(), 'US'),
    avatarColor: pickStr(colaborador?.colorAvatar, usuario.avatarColor, '#19679E'),
    nationalId: pickStr(colaborador?.cedula, usuario.nationalId),
    birthDate: pickStr(colaborador?.fechaNacimiento, (colaborador as any)?.birthDate, usuario.birthDate) || undefined,
    bloodType: pickStr(colaborador?.grupoSanguineo, (colaborador as any)?.bloodType, usuario.bloodType) || undefined,
    address: pickStr(colaborador?.direccion, (colaborador as any)?.address, usuario.address) || undefined,
    city: pickStr(colaborador?.ciudad, (colaborador as any)?.city, usuario.city) || undefined,
    emergencyContactName: pickStr(colaborador?.contactoEmergenciaNombre, colaborador?.emergencyContactName, usuario.emergencyContactName) || undefined,
    emergencyContactPhone: pickStr(colaborador?.contactoEmergenciaTelefono, colaborador?.emergencyContactPhone, usuario.emergencyContactPhone) || undefined,
    employeeId: pickStr(usuario.colaboradorId, usuario.employeeId, colaborador?.id) || undefined,
    competencies: Array.isArray(colaborador?.competencias) && colaborador.competencias.length > 0
      ? colaborador.competencias
      : Array.isArray(usuario.competencies) ? usuario.competencies : [],
    hseqStatus: (colaborador?.estadoHseq || usuario.hseqStatus || 'valid') as User['hseqStatus'],
    hseqExpiresAt: pickStr(colaborador?.venceHseq, usuario.hseqExpiresAt),
    canWorkHeights: Boolean(colaborador?.trabajoAlturas ?? usuario.canWorkHeights ?? colaborador?.canWorkHeights),
    certifications: Array.isArray(colaborador?.certificaciones)
      ? colaborador.certificaciones
      : Array.isArray(usuario.certifications) ? usuario.certifications : [],
    isActive: usuario.activo !== false && usuario.isActive !== false && colaborador?.activo !== false && colaborador?.status !== 'Inactivo',
    accountStatus: (usuario.estadoCuenta || usuario.accountStatus || 'activa') as User['accountStatus'],
  };
}

const PLACEHOLDER_VALUES = new Set(['usuario inteckno', 'usuario', 'sin nombre', '#00668f']);

export function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed !== '' && !PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
        return trimmed;
      }
    }
  }
  return '';
}

export function colaboradorFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const nombre = firstNonEmpty(raw.nombre, raw.name, 'Sistemas Inteckno');
  const fotoUrl = firstNonEmpty(raw.fotoUrl, raw.photoUrl);
  return {
    ...raw,
    _rawFirestoreId: id,
    id: id.startsWith('CNT-') || id.startsWith('PARTNER-') ? id : firstNonEmpty(raw.id, id),
    userId: firstNonEmpty(raw.usuarioAuthUid, raw.userId),
    documentId: firstNonEmpty(raw.cedula, raw.nationalId, raw.documentId),
    cedula: firstNonEmpty(raw.cedula, raw.nationalId, raw.documentId),
    name: nombre,
    nombre,
    email: firstNonEmpty(raw.correo, raw.email).toLowerCase(),
    phone: firstNonEmpty(raw.telefono, raw.phone),
    photoUrl: fotoUrl || undefined,
    fotoUrl: fotoUrl || undefined,
    avatarColor: firstNonEmpty(raw.colorAvatar, raw.avatarColor, '#E7FA70'),
    address: firstNonEmpty(raw.direccion, raw.address),
    city: firstNonEmpty(raw.ciudad, raw.city),
    birthDate: firstNonEmpty(raw.fechaNacimiento, raw.birthDate),
    bloodType: firstNonEmpty(raw.grupoSanguineo, raw.bloodType),
    position: firstNonEmpty(raw.cargo, raw.position),
    role: firstNonEmpty(raw.cargo, raw.role, raw.position),
    department: firstNonEmpty(raw.area, raw.department, 'Sistemas y Tecnología'),
    contractType: firstNonEmpty(raw.tipoContrato, raw.contractType, 'indefinido'),
    monthlyBaseSalary: Number(raw.salario ?? raw.monthlyBaseSalary ?? raw.baseSalaryCOP ?? 0),
    emergencyContact: firstNonEmpty(raw.contactoEmergenciaNombre, raw.emergencyContact, raw.emergencyContactName),
    emergencyPhone: firstNonEmpty(raw.contactoEmergenciaTelefono, raw.emergencyPhone, raw.emergencyContactPhone),
    canWorkHeights: Boolean(raw.trabajoAlturas ?? raw.canWorkHeights),
    hseqStatus: firstNonEmpty(raw.estadoHseq, raw.hseqStatus, 'vigente'),
    hseqExpiresAt: firstNonEmpty(raw.venceHseq, raw.hseqExpiresAt),
    certifications: Array.isArray(raw.certificaciones) ? raw.certificaciones : (Array.isArray(raw.certifications) ? raw.certifications : []),
    competencies: Array.isArray(raw.competencias) ? raw.competencias : (Array.isArray(raw.competencies) ? raw.competencies : []),
    status: raw.activo === false ? 'Inactivo' : 'Activo',
  };
}

export function usuarioAccesoToFirestore(user: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const uid = firstNonEmpty(user.uid, user.id);
  const colId = firstNonEmpty(user.colaboradorId, user.employeeId, toColaboradorId(user.cedula || user.nationalId));
  return {
    uid,
    codigoUsuario: firstNonEmpty(user.codigoUsuario, 'USR-001'),
    colaboradorId: colId,
    correo: firstNonEmpty(user.correo, user.email).toLowerCase(),
    rol: firstNonEmpty(user.rol, user.role, 'tecnico_stc'),
    rolEtiqueta: firstNonEmpty(user.rolEtiqueta, user.roleLabel, 'Colaborador Inteckno'),
    estadoCuenta: firstNonEmpty(user.estadoCuenta, user.accountStatus, 'activa'),
    activo: user.activo !== false && user.isActive !== false,
    creadoEn: firstNonEmpty(user.creadoEn, user.createdAt, now),
    actualizadoEn: now,
  };
}

export function colaboradorToFirestore(emp: Record<string, any>): Record<string, unknown> {
  const colId = firstNonEmpty(emp.id, toColaboradorId(emp.cedula || emp.nationalId || emp.documentId));
  return {
    id: colId,
    usuarioAuthUid: firstNonEmpty(emp.usuarioAuthUid, emp.userId),
    cedula: firstNonEmpty(emp.cedula, emp.nationalId, emp.documentId),
    nombre: firstNonEmpty(emp.nombre, emp.name),
    correo: firstNonEmpty(emp.correo, emp.email).toLowerCase(),
    telefono: firstNonEmpty(emp.telefono, emp.phone),
    fotoUrl: firstNonEmpty(emp.fotoUrl, emp.photoUrl),
    colorAvatar: firstNonEmpty(emp.colorAvatar, emp.avatarColor, '#E7FA70'),
    direccion: firstNonEmpty(emp.direccion, emp.address),
    ciudad: firstNonEmpty(emp.ciudad, emp.city),
    fechaNacimiento: firstNonEmpty(emp.fechaNacimiento, emp.birthDate),
    grupoSanguineo: firstNonEmpty(emp.grupoSanguineo, emp.bloodType),
    cargo: firstNonEmpty(emp.cargo, emp.position, emp.role),
    area: firstNonEmpty(emp.area, emp.department),
    tipoContrato: firstNonEmpty(emp.tipoContrato, emp.contractType),
    salario: Number(emp.salario ?? emp.monthlyBaseSalary ?? 0),
    contactoEmergenciaNombre: firstNonEmpty(emp.contactoEmergenciaNombre, emp.emergencyContactName, emp.emergencyContact),
    contactoEmergenciaTelefono: firstNonEmpty(emp.contactoEmergenciaTelefono, emp.emergencyContactPhone, emp.emergencyPhone),
    trabajoAlturas: Boolean(emp.trabajoAlturas ?? emp.canWorkHeights),
    estadoHseq: firstNonEmpty(emp.estadoHseq, emp.hseqStatus, 'vigente'),
    venceHseq: firstNonEmpty(emp.venceHseq, emp.hseqExpiresAt),
    certificaciones: Array.isArray(emp.certificaciones) ? emp.certificaciones : (Array.isArray(emp.certifications) ? emp.certifications : []),
    competencias: Array.isArray(emp.competencias) ? emp.competencias : (Array.isArray(emp.competencies) ? emp.competencies : []),
    activo: emp.activo !== false && emp.status !== 'Inactivo',
    actualizadoEn: new Date().toISOString(),
  };
}

const CATALOG_CODE_LABELS: Record<string, string> = {
  'cy-1': 'Colombia',
  'cy-2': 'Ecuador',
  'cy-3': 'Perú',
  'cy-4': 'México',
  'cy-5': 'Chile',
  'cy-6': 'Bolivia',
  'ct-1': 'Teleférico Urbano',
  'ct-2': 'Telecabina Desembragable',
  'ct-3': 'Funicular',
  'ct-4': 'Telesilla',
  'ct-5': 'Cablevía Agrícola / Industrial',
  'pt-v1': 'Contado / Anticipo 100%',
  'pt-v2': '15 días fecha factura (15 F/F)',
  'pt-v3': '30 días fecha factura (30 F/F)',
  'pt-v4': '45 días fecha factura (45 F/F)',
  'pt-v5': '60 días fecha factura (60 F/F)',
  'pm-1': 'Transferencia Bancaria Electrónica',
  'pm-2': 'Consignación Nacional',
  'pm-3': 'Cheque de Gerencia / Cruzado',
  'pm-4': 'Carta de Crédito / Giro Internacional',
};

export function resolveCatalogLabel(val: unknown, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : '';
  if (!s) return fallback;
  return CATALOG_CODE_LABELS[s] || s;
}

export function normalizeTerceroTipo(val: unknown): 'cliente' | 'proveedor' | 'ambos' | 'aliado' | 'persona' {
  const s = String(val || 'cliente').trim().toLowerCase();
  if (s === 'supplier' || s === 'vendor' || s === 'proveedor') return 'proveedor';
  if (s === 'both' || s === 'ambos') return 'ambos';
  if (s === 'aliado' || s === 'partner') return 'aliado';
  if (s === 'persona' || s === 'person' || s === 'contacto') return 'persona';
  return 'cliente';
}

export function terceroFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const nombre = firstNonEmpty(raw.nombre, raw.razonSocial, raw.name, 'Sin nombre');
  const tipo = normalizeTerceroTipo(raw.tipo ?? raw.type);
  const pais = resolveCatalogLabel(firstNonEmpty(raw.pais, raw.country, 'Colombia'), 'Colombia');
  const tipoSistema = resolveCatalogLabel(firstNonEmpty(raw.sistemaStc, raw.stcSystem, raw.tipoSistema, raw.cableType, raw.systemType));
  const correo = firstNonEmpty(raw.correo, raw.contactoCorreo, raw.email).toLowerCase();
  const telefono = firstNonEmpty(raw.telefono, raw.contactoTelefono, raw.phone);
  const contactoPrincipal = firstNonEmpty(raw.contactoPrincipal, raw.contact, raw.contactName);
  const contactoCargo = firstNonEmpty(raw.contactoCargo, raw.contactRole);
  const contactoTelefono = firstNonEmpty(raw.contactoTelefono, raw.telefono, raw.phone);
  const contactoCorreo = firstNonEmpty(raw.contactoCorreo, raw.correo, raw.email).toLowerCase();
  const contactos = Array.isArray(raw.contactos) ? raw.contactos : [];
  return {
    ...raw,
    _rawFirestoreId: id,
    id: id.startsWith('CNT-') || id.startsWith('PARTNER-') ? id : firstNonEmpty(raw.id, id),
    codigo: firstNonEmpty(raw.codigo, raw.code, id),
    type: tipo,
    tipo,
    name: nombre,
    nombre,
    company: nombre,
    razonSocial: firstNonEmpty(raw.razonSocial, nombre),
    nit: firstNonEmpty(raw.nit, raw.taxId),
    taxId: firstNonEmpty(raw.nit, raw.taxId),
    country: pais,
    pais,
    city: firstNonEmpty(raw.ciudad, raw.city),
    ciudad: firstNonEmpty(raw.ciudad, raw.city),
    address: firstNonEmpty(raw.direccion, raw.address),
    direccion: firstNonEmpty(raw.direccion, raw.address),
    cableType: tipoSistema,
    tipoSistema,
    sistemaStc: tipoSistema,
    systemType: tipoSistema,
    stcSystem: tipoSistema,
    duns: firstNonEmpty(raw.duns, raw.dunsId),
    dunsId: firstNonEmpty(raw.duns, raw.dunsId),
    etiquetas: Array.isArray(raw.etiquetas ?? raw.tags) ? (raw.etiquetas ?? raw.tags) : [],
    tags: Array.isArray(raw.tags ?? raw.etiquetas) ? (raw.tags ?? raw.etiquetas) : [],
    vendedorAsignadoId: firstNonEmpty(raw.vendedorAsignadoId, raw.salespersonId),
    vendedorAsignadoNombre: firstNonEmpty(raw.vendedorAsignadoNombre, raw.salespersonName),
    monedaListaPrecios: firstNonEmpty(raw.monedaListaPrecios, raw.pricelistCurrency, 'COP'),
    metodoPagoVentas: firstNonEmpty(raw.metodoPagoVentas, raw.paymentMethodSales),
    incoterm: firstNonEmpty(raw.incoterm),
    ubicacionIncoterm: firstNonEmpty(raw.ubicacionIncoterm, raw.incotermLocation),
    condicionesPagoCompras: firstNonEmpty(raw.condicionesPagoCompras, raw.paymentTermsPurchase),
    metodoPagoCompras: firstNonEmpty(raw.metodoPagoCompras, raw.paymentMethodPurchase),
    posicionFiscal: firstNonEmpty(raw.posicionFiscal, raw.fiscalPosition),
    referenciaInterna: firstNonEmpty(raw.referenciaInterna, raw.internalReference),
    industria: firstNonEmpty(raw.industria, raw.industry),
    cuentasBancarias: Array.isArray(raw.cuentasBancarias ?? raw.bankAccounts) ? (raw.cuentasBancarias ?? raw.bankAccounts) : [],
    qrPagoUrl: firstNonEmpty(raw.qrPagoUrl, raw.paymentQrUrl),
    swiftRoutingId: firstNonEmpty(raw.swiftRoutingId),
    billing: {
      bankAccounts: Array.isArray(raw.cuentasBancarias ?? raw.bankAccounts) ? (raw.cuentasBancarias ?? raw.bankAccounts) : [],
      paymentQrUrl: firstNonEmpty(raw.qrPagoUrl, raw.paymentQrUrl),
      swiftRoutingId: firstNonEmpty(raw.swiftRoutingId),
    },
    aliadosVinculados: Array.isArray(raw.aliadosVinculados ?? raw.linkedContactIds) ? (raw.aliadosVinculados ?? raw.linkedContactIds) : [],
    linkedContactIds: Array.isArray(raw.aliadosVinculados ?? raw.linkedContactIds) ? (raw.aliadosVinculados ?? raw.linkedContactIds) : [],
    empresaVinculadaId: normalizeTerceroTipo(raw.tipo ?? raw.type) === 'persona' ? firstNonEmpty(raw.empresaVinculadaId) : '',
    empresaVinculadaNombre: normalizeTerceroTipo(raw.tipo ?? raw.type) === 'persona' ? firstNonEmpty(raw.empresaVinculadaNombre) : '',
    notasInternas: firstNonEmpty(raw.notasInternas, raw.notes),
    comentarios: Array.isArray(raw.comentarios ?? raw.comments) ? (raw.comentarios ?? raw.comments) : [],
    nombreComercialDian: firstNonEmpty(raw.nombreComercialDian),
    regimenFiscal: firstNonEmpty(raw.regimenFiscal),
    granContribuyente: Boolean(raw.granContribuyente),
    obligacionesDian: Array.isArray(raw.obligacionesDian) ? raw.obligacionesDian : [],
    website: firstNonEmpty(raw.sitioWeb, raw.website),
    sitioWeb: firstNonEmpty(raw.sitioWeb, raw.website),
    email: correo,
    correo,
    phone: telefono,
    telefono,
    contact: contactoPrincipal,
    contactName: contactoPrincipal,
    contactoPrincipal,
    contactoCargo,
    role: contactoCargo,
    contactoTelefono,
    contactoCorreo,
    contactos,
    relatedContacts: contactos,
    criticality: firstNonEmpty(raw.criticidad, raw.criticality, 'media'),
    criticidad: firstNonEmpty(raw.criticidad, raw.criticality, 'media'),
    paymentTerms: firstNonEmpty(raw.condicionesPago, raw.paymentTerms, '30 días'),
    condicionesPago: firstNonEmpty(raw.condicionesPago, raw.paymentTerms, '30 días'),
    isHomologatedLegal: Boolean(raw.homologadoLegal ?? raw.isHomologatedLegal),
    homologadoLegal: Boolean(raw.homologadoLegal ?? raw.isHomologatedLegal),
    isHomologatedTechnical: Boolean(raw.homologadoTecnico ?? raw.isHomologatedTechnical),
    homologadoTecnico: Boolean(raw.homologadoTecnico ?? raw.isHomologatedTechnical),
    isActive: raw.activo !== false && raw.isActive !== false,
    activo: raw.activo !== false && raw.isActive !== false,
  };
}

export function terceroToFirestore(partner: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const rawId = firstNonEmpty(partner.id);
  const id = rawId && !rawId.startsWith('PARTNER-') && !rawId.startsWith('CNT-')
    ? rawId
    : toTerceroId(partner.nit || partner.taxId || rawId);
  const nombre = firstNonEmpty(partner.nombre, partner.razonSocial, partner.name);
  const pais = resolveCatalogLabel(firstNonEmpty(partner.pais, partner.country, 'Colombia'), 'Colombia');
  const tipoSistema = resolveCatalogLabel(firstNonEmpty(partner.sistemaStc, partner.stcSystem, partner.tipoSistema, partner.cableType, partner.systemType));
  const contactoPrincipal = firstNonEmpty(partner.contactoPrincipal, partner.contact, partner.contactName);
  const contactoCargo = firstNonEmpty(partner.contactoCargo, partner.contactRole);
  const contactoTelefono = firstNonEmpty(partner.contactoTelefono, partner.telefono, partner.phone);
  const contactoCorreo = firstNonEmpty(partner.contactoCorreo, partner.correo, partner.email).toLowerCase();
  const contactos = Array.isArray(partner.contactos ?? partner.relatedContacts)
    ? (partner.contactos ?? partner.relatedContacts)
    : [];
  const normalizedTipo = normalizeTerceroTipo(partner.tipo ?? partner.type);
  return {
    id,
    codigo: id,
    tipo: normalizedTipo,
    nombre,
    razonSocial: firstNonEmpty(partner.razonSocial, nombre),
    nit: firstNonEmpty(partner.nit, partner.taxId),
    pais,
    ciudad: firstNonEmpty(partner.ciudad, partner.city),
    direccion: firstNonEmpty(partner.direccion, partner.address),
    tipoSistema,
    sistemaStc: tipoSistema,
    duns: firstNonEmpty(partner.duns, partner.dunsId),
    sitioWeb: firstNonEmpty(partner.sitioWeb, partner.website),
    correo: firstNonEmpty(partner.correo, contactoCorreo, partner.email).toLowerCase(),
    telefono: firstNonEmpty(partner.telefono, contactoTelefono, partner.phone),
    contactoPrincipal,
    contactoCargo,
    contactoTelefono,
    contactoCorreo,
    etiquetas: Array.isArray(partner.etiquetas ?? partner.tags) ? (partner.etiquetas ?? partner.tags) : [],
    contactos,
    criticidad: firstNonEmpty(partner.criticidad, partner.criticality, 'media'),
    condicionesPagoId: firstNonEmpty(partner.condicionesPagoId),
    condicionesPago: resolveCatalogLabel(firstNonEmpty(partner.condicionesPago, partner.salesPurchases?.paymentTermsSales, partner.salesPurchases?.paymentTerms, partner.paymentTerms, '30 días'), '30 días'),
    vendedorAsignadoId: firstNonEmpty(partner.vendedorAsignadoId, partner.salesPurchases?.assignedSalespersonId, partner.salespersonId),
    vendedorAsignadoNombre: firstNonEmpty(partner.vendedorAsignadoNombre, partner.salesPurchases?.assignedSalespersonName, partner.salespersonName),
    monedaListaPrecios: firstNonEmpty(partner.monedaListaPrecios, partner.salesPurchases?.priceListCurrency, partner.salesPurchases?.priceList, partner.pricelistCurrency, 'COP'),
    metodoPagoVentas: resolveCatalogLabel(firstNonEmpty(partner.metodoPagoVentas, partner.salesPurchases?.paymentMethodSales, partner.salesPurchases?.paymentMethod, partner.paymentMethodSales)),
    incoterm: firstNonEmpty(partner.incoterm, partner.salesPurchases?.incoterm),
    ubicacionIncoterm: firstNonEmpty(partner.ubicacionIncoterm, partner.salesPurchases?.incotermLocation, partner.incotermLocation),
    condicionesPagoCompras: resolveCatalogLabel(firstNonEmpty(partner.condicionesPagoCompras, partner.salesPurchases?.paymentTermsPurchases, partner.salesPurchases?.purchasePaymentTerms, partner.paymentTermsPurchase)),
    metodoPagoCompras: resolveCatalogLabel(firstNonEmpty(partner.metodoPagoCompras, partner.salesPurchases?.paymentMethodPurchases, partner.salesPurchases?.purchasePaymentMethod, partner.paymentMethodPurchase)),
    posicionFiscal: firstNonEmpty(partner.posicionFiscal, partner.salesPurchases?.fiscalPosition, partner.fiscalPosition),
    referenciaInterna: firstNonEmpty(partner.referenciaInterna, partner.salesPurchases?.internalReference, partner.internalReference),
    industria: firstNonEmpty(partner.industria, partner.salesPurchases?.industry, partner.industry),
    cuentasBancarias: Array.isArray(partner.cuentasBancarias ?? partner.billing?.bankAccounts ?? partner.bankAccounts)
      ? (partner.cuentasBancarias ?? partner.billing?.bankAccounts ?? partner.bankAccounts)
      : [],
    qrPagoUrl: firstNonEmpty(partner.qrPagoUrl, partner.billing?.paymentQrUrl, partner.paymentQrUrl),
    swiftRoutingId: firstNonEmpty(partner.swiftRoutingId, partner.billing?.swiftRoutingId),
    aliadosVinculados: Array.isArray(partner.aliadosVinculados ?? partner.linkedContactIds)
      ? (partner.aliadosVinculados ?? partner.linkedContactIds)
      : [],
    empresaVinculadaId: normalizedTipo === 'persona' ? firstNonEmpty(partner.empresaVinculadaId) : '',
    empresaVinculadaNombre: normalizedTipo === 'persona' ? firstNonEmpty(partner.empresaVinculadaNombre) : '',
    notasInternas: firstNonEmpty(partner.notasInternas, partner.internalNotes, partner.notes),
    comentarios: Array.isArray(partner.comentarios ?? partner.comments) ? (partner.comentarios ?? partner.comments) : [],
    nombreComercialDian: firstNonEmpty(partner.nombreComercialDian, partner.dianBilling?.commercialName),
    regimenFiscal: firstNonEmpty(partner.regimenFiscal, partner.dianBilling?.fiscalRegime),
    granContribuyente: Boolean(partner.granContribuyente ?? partner.dianBilling?.isLargeTaxpayer),
    obligacionesDian: Array.isArray(partner.obligacionesDian ?? partner.dianBilling?.responsibilities)
      ? (partner.obligacionesDian ?? partner.dianBilling?.responsibilities)
      : [],
    homologadoLegal: Boolean(partner.homologadoLegal ?? partner.isHomologatedLegal),
    homologadoTecnico: Boolean(partner.homologadoTecnico ?? partner.isHomologatedTechnical),
    activo: partner.activo !== false && partner.isActive !== false,
    creadoEn: firstNonEmpty(partner.creadoEn, partner.createdAt, now),
    actualizadoEn: now,
  };
}

const STAGE_NORMALIZATION_MAP: Record<string, string> = {
  prospeccion: 'prospecting',
  prospecting: 'prospecting',
  calificacion: 'qualification',
  qualification: 'qualification',
  levantamiento_tecnico: 'technical_proposal',
  oferta_tecnica: 'technical_proposal',
  technical_offer: 'technical_proposal',
  technical_proposal: 'technical_proposal',
  cotizacion_apu: 'economic_proposal',
  oferta_economica: 'economic_proposal',
  propuesta_enviada: 'economic_proposal',
  economic_offer: 'economic_proposal',
  economic_proposal: 'economic_proposal',
  negociacion: 'under_review',
  revision_cliente: 'under_review',
  client_review: 'under_review',
  under_review: 'under_review',
  ganada: 'awarded',
  won: 'awarded',
  awarded: 'awarded',
  perdida: 'lost',
  lost: 'lost',
  cancelada: 'lost',
};

export function normalizeOpportunityStage(rawStage: unknown): string {
  const key = String(rawStage || 'prospecting')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return STAGE_NORMALIZATION_MAP[key] || 'prospecting';
}

export function oportunidadFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const titulo = firstNonEmpty(raw.titulo, raw.title, raw.codigo, id);
  const codigo = firstNonEmpty(raw.codigo, raw.code, id);
  const terceroId = firstNonEmpty(raw.terceroId, raw.clientId);
  const clienteNombre = firstNonEmpty(raw.terceroNombre, raw.clienteNombre, raw.clientName, 'Sin cliente');
  const clienteNit = firstNonEmpty(raw.clienteNit, raw.clientNit);
  const contactoId = firstNonEmpty(raw.contactoId, raw.contactId);
  const contactoNombre = firstNonEmpty(raw.contactoNombre, raw.clientContactPerson, raw.contactName);
  const contactoCargo = firstNonEmpty(raw.contactoCargo, raw.contactRole);
  const contactoTelefono = firstNonEmpty(raw.contactoTelefono, raw.clientPhone, raw.contactPhone);
  const contactoCorreo = firstNonEmpty(raw.contactoCorreo, raw.clientEmail, raw.contactEmail);
  const tipoSistema = resolveCatalogLabel(firstNonEmpty(raw.tipoSistema, raw.cableType, 'ingenieria_stc'));
  const pais = resolveCatalogLabel(firstNonEmpty(raw.pais, raw.country, 'Colombia'), 'Colombia');
  const moneda = firstNonEmpty(raw.moneda, raw.currency, 'COP');
  const valorEstimado = Number(raw.valorEstimado ?? raw.estimatedValue ?? 0);
  const valorEstimadoUsd = Number(raw.valorEstimadoUsd ?? raw.estimatedValueUSD ?? raw.estimatedValueUsd ?? 0);
  const etapa = normalizeOpportunityStage(firstNonEmpty(raw.etapa, raw.stage, 'prospecting'));
  const probabilidadCierre = Number(raw.probabilidadCierre ?? raw.probability ?? 20);
  const fechaCierreEstimada = firstNonEmpty(raw.fechaCierreEstimada, raw.expectedCloseDate);
  const responsableId = firstNonEmpty(raw.responsableId, raw.assignedOwnerId);
  const responsableNombre = firstNonEmpty(raw.responsableNombre, raw.assignedOwnerName);
  const origen = firstNonEmpty(raw.origen, raw.source, 'directo');
  const notas = firstNonEmpty(raw.notas, raw.notes);
  const creadoEn = firstNonEmpty(raw.creadoEn, raw.createdAt);
  const actualizadoEn = firstNonEmpty(raw.actualizadoEn, raw.updatedAt);

  return {
    ...raw,
    _rawFirestoreId: id,
    id: id.startsWith('CNT-') || id.startsWith('PARTNER-') ? id : firstNonEmpty(raw.id, id),
    codigo,
    code: codigo,
    titulo,
    title: titulo,
    terceroId,
    clientId: terceroId,
    clienteNombre,
    clientName: clienteNombre,
    clienteNit,
    clientNit: clienteNit,
    contactoId,
    contactId: contactoId,
    contactoNombre,
    clientContactPerson: contactoNombre,
    contactName: contactoNombre,
    contactoCargo,
    contactRole: contactoCargo,
    contactoTelefono,
    clientPhone: contactoTelefono,
    contactPhone: contactoTelefono,
    contactoCorreo,
    clientEmail: contactoCorreo,
    contactEmail: contactoCorreo,
    tipoSistema,
    cableType: tipoSistema,
    pais,
    country: pais,
    moneda,
    currency: moneda,
    valorEstimado,
    estimatedValue: valorEstimado,
    valorEstimadoUsd,
    estimatedValueUSD: valorEstimadoUsd,
    etapa,
    stage: etapa || 'prospeccion',
    probabilidadCierre,
    probability: probabilidadCierre,
    fechaCierreEstimada,
    expectedCloseDate: fechaCierreEstimada,
    responsableId,
    assignedOwnerId: responsableId,
    responsableNombre,
    assignedOwnerName: responsableNombre,
    origen,
    source: origen,
    notas,
    notes: notas,
    creadoEn,
    createdAt: creadoEn,
    actualizadoEn,
    updatedAt: actualizadoEn,
    comiteCliente: Array.isArray(raw.comiteCliente ?? raw.buyingCenter) ? (raw.comiteCliente ?? raw.buyingCenter) : [],
    buyingCenter: Array.isArray(raw.buyingCenter ?? raw.comiteCliente) ? (raw.buyingCenter ?? raw.comiteCliente) : [],
    bitacora: Array.isArray(raw.bitacora ?? raw.activities) ? (raw.bitacora ?? raw.activities) : [],
    activities: Array.isArray(raw.activities ?? raw.bitacora) ? (raw.activities ?? raw.bitacora) : [],
    cotizaciones: Array.isArray(raw.cotizaciones ?? raw.quotes) ? (raw.cotizaciones ?? raw.quotes) : [],
    quotes: Array.isArray(raw.quotes ?? raw.cotizaciones) ? (raw.quotes ?? raw.cotizaciones) : [],
    pliegos: Array.isArray(raw.pliegos ?? raw.tenders) ? (raw.pliegos ?? raw.tenders) : [],
    tenders: Array.isArray(raw.tenders ?? raw.pliegos) ? (raw.tenders ?? raw.pliegos) : [],
    etiquetas: Array.isArray(raw.etiquetas ?? raw.tags) ? (raw.etiquetas ?? raw.tags) : [],
    tags: Array.isArray(raw.tags ?? raw.etiquetas) ? (raw.tags ?? raw.etiquetas) : [],
  };
}

export function oportunidadToFirestore(opp: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const id = firstNonEmpty(opp.id, toReadableSeqId('OPO', new Date().getFullYear(), 1));
  return stripUndefined({
    id,
    codigo: firstNonEmpty(opp.codigo, opp.code, id),
    titulo: firstNonEmpty(opp.titulo, opp.title),
    terceroId: firstNonEmpty(opp.terceroId, opp.clientId),
    clienteNombre: firstNonEmpty(opp.clienteNombre, opp.clientName),
    clienteNit: firstNonEmpty(opp.clienteNit, opp.clientNit),
    contactoId: firstNonEmpty(opp.contactoId, opp.contactId),
    contactoNombre: firstNonEmpty(opp.contactoNombre, opp.contactName),
    contactoCargo: firstNonEmpty(opp.contactoCargo, opp.contactRole),
    contactoTelefono: firstNonEmpty(opp.contactoTelefono, opp.contactPhone),
    contactoCorreo: firstNonEmpty(opp.contactoCorreo, opp.contactEmail),
    tipoSistema: firstNonEmpty(opp.tipoSistema, opp.cableType, 'ingenieria_stc'),
    pais: firstNonEmpty(opp.pais, opp.country, 'Colombia'),
    moneda: firstNonEmpty(opp.moneda, opp.currency, 'COP'),
    valorEstimado: Number(opp.valorEstimado ?? opp.estimatedValue ?? 0),
    valorEstimadoUsd: Number(opp.valorEstimadoUsd ?? opp.estimatedValueUsd ?? 0),
    etapa: firstNonEmpty(opp.stage, opp.etapa, 'prospeccion'),
    probabilidadCierre: Number(opp.probabilidadCierre ?? opp.probability ?? 20),
    fechaCierreEstimada: firstNonEmpty(opp.fechaCierreEstimada, opp.expectedCloseDate),
    responsableId: firstNonEmpty(opp.responsableId, opp.assignedOwnerId),
    responsableNombre: firstNonEmpty(opp.responsableNombre, opp.assignedOwnerName),
    origen: firstNonEmpty(opp.origen, opp.source, 'directo'),
    notas: firstNonEmpty(opp.notas, opp.notes),
    creadoEn: firstNonEmpty(opp.creadoEn, opp.createdAt, now),
    actualizadoEn: now,
  });
}

// ============================================================================
// MAPPERS ESPAÑOL V3: APU, PROPUESTAS, CONTRATOS Y PROYECTOS
// ============================================================================

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function presupuestoApuFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const titulo = firstNonEmpty(raw.titulo, raw.title, 'Presupuesto APU');
  return {
    ...raw,
    id: firstNonEmpty(raw.id, id),
    codigo: firstNonEmpty(raw.codigo, raw.code, id),
    titulo,
    title: titulo,
    oportunidadId: firstNonEmpty(raw.oportunidadId, raw.opportunityId),
    terceroId: firstNonEmpty(raw.terceroId, raw.clientId),
    clienteNombre: firstNonEmpty(raw.clienteNombre, raw.clientName),
    moneda: firstNonEmpty(raw.moneda, raw.currency, 'COP'),
    currency: firstNonEmpty(raw.moneda, raw.currency, 'COP'),
    capitulos: Array.isArray(raw.capitulos) ? raw.capitulos : [],
    subtotalCostoDirecto: Number(raw.subtotalCostoDirecto ?? 0),
    totalPresupuesto: Number(raw.totalPresupuesto ?? 0),
    estado: firstNonEmpty(raw.estado, raw.status, 'borrador'),
    creadoEn: firstNonEmpty(raw.creadoEn, raw.createdAt),
    actualizadoEn: firstNonEmpty(raw.actualizadoEn, raw.updatedAt),
  };
}

export function presupuestoApuToFirestore(apu: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const id = firstNonEmpty(apu.id, `APU-${Date.now()}`);
  return stripUndefined({
    id,
    codigo: firstNonEmpty(apu.codigo, apu.code, id),
    titulo: firstNonEmpty(apu.titulo, apu.title, 'Presupuesto APU'),
    oportunidadId: firstNonEmpty(apu.oportunidadId, apu.opportunityId),
    terceroId: firstNonEmpty(apu.terceroId, apu.clientId),
    clienteNombre: firstNonEmpty(apu.clienteNombre, apu.clientName),
    moneda: firstNonEmpty(apu.moneda, apu.currency, 'COP'),
    capitulos: Array.isArray(apu.capitulos) ? apu.capitulos : [],
    subtotalCostoDirecto: Number(apu.subtotalCostoDirecto ?? 0),
    totalPresupuesto: Number(apu.totalPresupuesto ?? 0),
    estado: firstNonEmpty(apu.estado, apu.status, 'borrador'),
    creadoEn: firstNonEmpty(apu.creadoEn, apu.createdAt, now),
    actualizadoEn: now,
  });
}

export function propuestaFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const titulo = firstNonEmpty(raw.titulo, raw.title, 'Propuesta Comercial');
  return {
    ...raw,
    id: firstNonEmpty(raw.id, id),
    codigo: firstNonEmpty(raw.codigo, raw.code, id),
    titulo,
    title: titulo,
    oportunidadId: firstNonEmpty(raw.oportunidadId, raw.opportunityId),
    presupuestoApuId: firstNonEmpty(raw.presupuestoApuId),
    terceroId: firstNonEmpty(raw.terceroId, raw.clientId),
    clienteNombre: firstNonEmpty(raw.clienteNombre, raw.clientName),
    moneda: firstNonEmpty(raw.moneda, raw.currency, 'COP'),
    valorTotal: Number(raw.valorTotal ?? raw.totalValue ?? 0),
    version: Number(raw.version ?? 1),
    estado: firstNonEmpty(raw.estado, raw.status, 'borrador'),
    creadoEn: firstNonEmpty(raw.creadoEn, raw.createdAt),
    actualizadoEn: firstNonEmpty(raw.actualizadoEn, raw.updatedAt),
  };
}

export function propuestaToFirestore(prop: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const id = firstNonEmpty(prop.id, `PROP-${Date.now()}`);
  return stripUndefined({
    id,
    codigo: firstNonEmpty(prop.codigo, prop.code, id),
    titulo: firstNonEmpty(prop.titulo, prop.title, 'Propuesta Comercial'),
    oportunidadId: firstNonEmpty(prop.oportunidadId, prop.opportunityId),
    presupuestoApuId: firstNonEmpty(prop.presupuestoApuId),
    terceroId: firstNonEmpty(prop.terceroId, prop.clientId),
    clienteNombre: firstNonEmpty(prop.clienteNombre, prop.clientName),
    moneda: firstNonEmpty(prop.moneda, prop.currency, 'COP'),
    valorTotal: Number(prop.valorTotal ?? prop.totalValue ?? 0),
    version: Number(prop.version ?? 1),
    estado: firstNonEmpty(prop.estado, prop.status, 'borrador'),
    creadoEn: firstNonEmpty(prop.creadoEn, prop.createdAt, now),
    actualizadoEn: now,
  });
}

export function contratoFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const titulo = firstNonEmpty(raw.titulo, raw.title, 'Contrato Comercial');
  return {
    ...raw,
    id: firstNonEmpty(raw.id, id),
    codigo: firstNonEmpty(raw.codigo, raw.code, id),
    titulo,
    title: titulo,
    oportunidadId: firstNonEmpty(raw.oportunidadId, raw.opportunityId),
    propuestaId: firstNonEmpty(raw.propuestaId),
    presupuestoApuId: firstNonEmpty(raw.presupuestoApuId),
    terceroId: firstNonEmpty(raw.terceroId, raw.clientId),
    clienteNombre: firstNonEmpty(raw.clienteNombre, raw.clientName),
    moneda: firstNonEmpty(raw.moneda, raw.currency, 'COP'),
    valorContrato: Number(raw.valorContrato ?? raw.contractValue ?? 0),
    estado: firstNonEmpty(raw.estado, raw.status, 'vigente'),
    creadoEn: firstNonEmpty(raw.creadoEn, raw.createdAt),
    actualizadoEn: firstNonEmpty(raw.actualizadoEn, raw.updatedAt),
  };
}

export function contratoToFirestore(ctr: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const id = firstNonEmpty(ctr.id, `CTR-${Date.now()}`);
  return stripUndefined({
    id,
    codigo: firstNonEmpty(ctr.codigo, ctr.code, id),
    titulo: firstNonEmpty(ctr.titulo, ctr.title, 'Contrato Comercial'),
    oportunidadId: firstNonEmpty(ctr.oportunidadId, ctr.opportunityId),
    propuestaId: firstNonEmpty(ctr.propuestaId),
    presupuestoApuId: firstNonEmpty(ctr.presupuestoApuId),
    terceroId: firstNonEmpty(ctr.terceroId, ctr.clientId),
    clienteNombre: firstNonEmpty(ctr.clienteNombre, ctr.clientName),
    moneda: firstNonEmpty(ctr.moneda, ctr.currency, 'COP'),
    valorContrato: Number(ctr.valorContrato ?? ctr.contractValue ?? 0),
    estado: firstNonEmpty(ctr.estado, ctr.status, 'vigente'),
    creadoEn: firstNonEmpty(ctr.creadoEn, ctr.createdAt, now),
    actualizadoEn: now,
  });
}

export function proyectoFromFirestore(id: string, raw: Record<string, unknown>): Record<string, any> {
  const nombre = firstNonEmpty(raw.nombre, raw.name, 'Proyecto Sin Nombre');
  const codigo = firstNonEmpty(raw.codigo, raw.code, id);
  const terceroId = firstNonEmpty(raw.terceroId, raw.clientId);
  const clienteNombre = firstNonEmpty(raw.clienteNombre, raw.clientName);
  const responsableId = firstNonEmpty(raw.responsableId, raw.managerId);
  const responsableNombre = firstNonEmpty(raw.responsableNombre, raw.manager);
  const moneda = firstNonEmpty(raw.moneda, raw.currency, 'COP');
  const presupuesto = Number(raw.presupuesto ?? raw.budget ?? 0);
  const estado = firstNonEmpty(raw.estado, raw.status, 'activo');
  const pais = resolveCatalogLabel(firstNonEmpty(raw.pais, raw.country, 'Colombia'), 'Colombia');

  return {
    ...raw,
    id: firstNonEmpty(raw.id, id),
    codigo,
    code: codigo,
    nombre,
    name: nombre,
    terceroId,
    clientId: terceroId,
    clienteNombre,
    clientName: clienteNombre,
    responsableId,
    managerId: responsableId,
    responsableNombre,
    manager: responsableNombre,
    moneda,
    currency: moneda,
    presupuesto,
    budget: presupuesto,
    estado,
    status: estado,
    pais,
    country: pais,
    costMatrix: Array.isArray(raw.costMatrix ?? raw.partidasCosto) ? (raw.costMatrix ?? raw.partidasCosto) : [],
    partidasCosto: Array.isArray(raw.partidasCosto ?? raw.costMatrix) ? (raw.partidasCosto ?? raw.costMatrix) : [],
    bom: Array.isArray(raw.bom ?? raw.listaMateriales) ? (raw.bom ?? raw.listaMateriales) : [],
    listaMateriales: Array.isArray(raw.listaMateriales ?? raw.bom) ? (raw.listaMateriales ?? raw.bom) : [],
    wbsTasks: Array.isArray(raw.wbsTasks ?? raw.actividades) ? (raw.wbsTasks ?? raw.actividades) : [],
    actividades: Array.isArray(raw.actividades ?? raw.wbsTasks) ? (raw.actividades ?? raw.wbsTasks) : [],
    billingItems: Array.isArray(raw.billingItems ?? raw.hitosFacturacion) ? (raw.billingItems ?? raw.hitosFacturacion) : [],
    hitosFacturacion: Array.isArray(raw.hitosFacturacion ?? raw.billingItems) ? (raw.hitosFacturacion ?? raw.billingItems) : [],
    ...(raw.offerBudget ? { offerBudget: raw.offerBudget } : {}),
    ...(Array.isArray(raw.projectItems) ? { projectItems: raw.projectItems } : {}),
    ...(raw.presupuestoPlanificado !== undefined ? { presupuestoPlanificado: Number(raw.presupuestoPlanificado) } : {}),
    ...(raw.leader ? { leader: raw.leader } : {}),
    ...(raw.leaderName ? { leaderName: raw.leaderName } : {}),
    ...(raw.contactoNombre ? { contactoNombre: raw.contactoNombre } : {}),
    ...(raw.clientContactPerson ? { clientContactPerson: raw.clientContactPerson } : {}),
  };
}

export function proyectoToFirestore(pry: Record<string, any>): Record<string, unknown> {
  const now = new Date().toISOString();
  const id = firstNonEmpty(pry.id, `PRY-${Date.now()}`);
  return stripUndefined({
    id,
    codigo: firstNonEmpty(pry.codigo, pry.code, id),
    nombre: firstNonEmpty(pry.nombre, pry.name, 'Proyecto Sin Nombre'),
    terceroId: firstNonEmpty(pry.terceroId, pry.clientId),
    clienteNombre: firstNonEmpty(pry.clienteNombre, pry.clientName),
    responsableId: firstNonEmpty(pry.responsableId, pry.managerId),
    responsableNombre: firstNonEmpty(pry.responsableNombre, pry.manager),
    moneda: firstNonEmpty(pry.moneda, pry.currency, 'COP'),
    presupuesto: Number(pry.presupuesto ?? pry.budget ?? 0),
    estado: firstNonEmpty(pry.estado, pry.status, 'activo'),
    pais: resolveCatalogLabel(firstNonEmpty(pry.pais, pry.country, 'Colombia'), 'Colombia'),
    contratoId: firstNonEmpty(pry.contratoId, pry.contractId),
    presupuestoApuId: firstNonEmpty(pry.presupuestoApuId),
    partidasCosto: Array.isArray(pry.partidasCosto ?? pry.costMatrix) ? (pry.partidasCosto ?? pry.costMatrix) : [],
    listaMateriales: Array.isArray(pry.listaMateriales ?? pry.bom) ? (pry.listaMateriales ?? pry.bom) : [],
    actividades: Array.isArray(pry.actividades ?? pry.wbsTasks) ? (pry.actividades ?? pry.wbsTasks) : [],
    hitosFacturacion: Array.isArray(pry.hitosFacturacion ?? pry.billingItems) ? (pry.hitosFacturacion ?? pry.billingItems) : [],
    offerBudget: pry.offerBudget,
    projectItems: Array.isArray(pry.projectItems) ? pry.projectItems : undefined,
    presupuestoPlanificado: pry.presupuestoPlanificado !== undefined ? Number(pry.presupuestoPlanificado) : undefined,
    budgetPV: pry.budgetPV !== undefined ? Number(pry.budgetPV) : undefined,
    contractAmount: pry.contractAmount !== undefined ? Number(pry.contractAmount) : undefined,
    leader: pry.leader,
    leaderName: pry.leaderName,
    contactoNombre: pry.contactoNombre,
    clientContactPerson: pry.clientContactPerson,
    creadoEn: firstNonEmpty(pry.creadoEn, pry.createdAt, now),
    actualizadoEn: now,
  });
}


export function kardexToFirestore(entry: InventoryAuditLog): Record<string, unknown> {
  return JSON.parse(JSON.stringify({
    id: entry.id,
    fecha: entry.timestamp,
    productoId: entry.productId,
    productoNombre: entry.productName,
    productoSku: entry.productSku,
    variacion: entry.delta,
    stockAnterior: entry.previousStock,
    stockNuevo: entry.newStock,
    motivo: entry.reason,
    origen: entry.source,
    usuarioId: entry.userId,
    usuarioNombre: entry.userName,
    usuarioCorreo: entry.userEmail,
    ...(entry.projectCode ? { proyectoCodigo: entry.projectCode } : {}),
    actualizadoEn: new Date().toISOString(),
  }));
}

export function kardexFromFirestore(raw: Record<string, any>): InventoryAuditLog {
  return {
    id: String(raw.id || ''),
    timestamp: String(raw.fecha || raw.timestamp || raw.actualizadoEn || raw._recordedAt || ''),
    productId: String(raw.productoId || raw.productId || ''),
    productName: String(raw.productoNombre || raw.productName || ''),
    productSku: String(raw.productoSku || raw.productSku || raw.sku || ''),
    delta: Number(raw.variacion ?? raw.delta ?? raw.cantidad ?? 0),
    previousStock: Number(raw.stockAnterior ?? raw.previousStock ?? 0),
    newStock: Number(raw.stockNuevo ?? raw.newStock ?? 0),
    reason: String(raw.motivo || raw.reason || ''),
    source: (raw.origen || raw.source || 'manual') as InventoryAuditLog['source'],
    userId: String(raw.usuarioId || raw.userId || ''),
    userName: String(raw.usuarioNombre || raw.userName || ''),
    userEmail: String(raw.usuarioCorreo || raw.userEmail || ''),
    ...(raw.proyectoCodigo || raw.projectCode ? { projectCode: String(raw.proyectoCodigo || raw.projectCode) } : {}),
  };
}


export function remisionToFirestore(rem: DispatchRemission): Record<string, unknown> {
  return JSON.parse(JSON.stringify({
    id: rem.id,
    numeroRemision: rem.remissionNumber,
    tipo: rem.type,
    ...((rem as any).dispatchCategory ? { categoriaDespacho: (rem as any).dispatchCategory } : {}),
    ...((rem as any).returnReason ? { motivoReingreso: (rem as any).returnReason } : {}),
    estado: rem.status,
    fechaSalida: rem.departureDate,
    ...(rem.expectedReturnDate ? { fechaRetornoEsperada: rem.expectedReturnDate } : {}),
    proyectoId: rem.projectId,
    proyectoCodigo: rem.projectCode,
    proyectoNombre: rem.projectName,
    ...(rem.itemCode ? { itemCodigo: rem.itemCode } : {}),
    responsableId: rem.responsibleTechnicianId,
    responsableNombre: rem.responsibleTechnicianName,
    ...(rem.notes ? { notas: rem.notes } : {}),
    ...(rem.recipientSignatureUrl ? { firmaEntregaUrl: rem.recipientSignatureUrl } : {}),
    ...(rem.recipientSignerName ? { firmaEntregaNombre: rem.recipientSignerName } : {}),
    ...(rem.recipientSignerDoc ? { firmaEntregaDocumento: rem.recipientSignerDoc } : {}),
    ...(rem.recipientSignedAt ? { firmaEntregaFecha: rem.recipientSignedAt } : {}),
    ...(rem.returnSignatureUrl ? { firmaRetornoUrl: rem.returnSignatureUrl } : {}),
    ...(rem.returnSignerName ? { firmaRetornoNombre: rem.returnSignerName } : {}),
    ...(rem.returnSignerDoc ? { firmaRetornoDocumento: rem.returnSignerDoc } : {}),
    ...(rem.returnSignedAt ? { firmaRetornoFecha: rem.returnSignedAt } : {}),
    valorConsumidoTotalCOP: rem.totalConsumedValueCOP ?? 0,
    valorConsumidoTotalUSD: rem.totalConsumedValueUSD ?? 0,
    totalDespachado: rem.totalDispatchedItems ?? 0,
    totalRetornado: rem.totalReturnedItems ?? 0,
    items: rem.items || [],
    ...((rem as any).createdAt ? { creadoEn: (rem as any).createdAt } : {}),
    actualizadoEn: new Date().toISOString(),
  }));
}

export function remisionFromFirestore(raw: Record<string, any>): DispatchRemission {
  return {
    id: String(raw.id || ''),
    remissionNumber: String(raw.numeroRemision || raw.remissionNumber || ''),
    type: (raw.tipo || raw.type || 'herramienta_equipo') as DispatchRemission['type'],
    ...(raw.categoriaDespacho || raw.dispatchCategory ? { dispatchCategory: String(raw.categoriaDespacho || raw.dispatchCategory) } : {}),
    ...(raw.motivoReingreso || raw.returnReason ? { returnReason: String(raw.motivoReingreso || raw.returnReason) } : {}),
    status: (raw.estado || raw.status || 'en_campo') as DispatchRemission['status'],
    departureDate: String(raw.fechaSalida || raw.departureDate || ''),
    expectedReturnDate: String(raw.fechaRetornoEsperada || raw.expectedReturnDate || ''),
    projectId: String(raw.proyectoId || raw.projectId || ''),
    projectCode: String(raw.proyectoCodigo || raw.projectCode || ''),
    projectName: String(raw.proyectoNombre || raw.projectName || ''),
    ...(raw.itemCodigo || raw.itemCode ? { itemCode: String(raw.itemCodigo || raw.itemCode) } : {}),
    responsibleTechnicianId: String(raw.responsableId || raw.responsibleTechnicianId || ''),
    responsibleTechnicianName: String(raw.responsableNombre || raw.responsibleTechnicianName || ''),
    ...(raw.notas || raw.notes ? { notes: String(raw.notas || raw.notes) } : {}),
    ...(raw.firmaEntregaUrl || raw.recipientSignatureUrl
      ? { recipientSignatureUrl: String(raw.firmaEntregaUrl || raw.recipientSignatureUrl) }
      : {}),
    ...(raw.firmaEntregaNombre || raw.recipientSignerName
      ? { recipientSignerName: String(raw.firmaEntregaNombre || raw.recipientSignerName) }
      : {}),
    ...(raw.firmaEntregaDocumento || raw.recipientSignerDoc
      ? { recipientSignerDoc: String(raw.firmaEntregaDocumento || raw.recipientSignerDoc) }
      : {}),
    ...(raw.firmaEntregaFecha || raw.recipientSignedAt
      ? { recipientSignedAt: String(raw.firmaEntregaFecha || raw.recipientSignedAt) }
      : {}),
    ...(raw.firmaRetornoUrl || raw.returnSignatureUrl
      ? { returnSignatureUrl: String(raw.firmaRetornoUrl || raw.returnSignatureUrl) }
      : {}),
    ...(raw.firmaRetornoNombre || raw.returnSignerName
      ? { returnSignerName: String(raw.firmaRetornoNombre || raw.returnSignerName) }
      : {}),
    ...(raw.firmaRetornoDocumento || raw.returnSignerDoc
      ? { returnSignerDoc: String(raw.firmaRetornoDocumento || raw.returnSignerDoc) }
      : {}),
    ...(raw.firmaRetornoFecha || raw.returnSignedAt
      ? { returnSignedAt: String(raw.firmaRetornoFecha || raw.returnSignedAt) }
      : {}),
    totalConsumedValueCOP: Number(raw.valorConsumidoTotalCOP ?? raw.totalConsumedValueCOP ?? 0),
    totalConsumedValueUSD: Number(raw.valorConsumidoTotalUSD ?? raw.totalConsumedValueUSD ?? 0),
    totalDispatchedItems: Number(raw.totalDespachado ?? raw.totalDispatchedItems ?? 0),
    totalReturnedItems: Number(raw.totalRetornado ?? raw.totalReturnedItems ?? 0),
    items: Array.isArray(raw.items) ? raw.items : [],
  };
}


export function productoToFirestore(prod: Product): { id: string } & Record<string, unknown> {
  return JSON.parse(JSON.stringify({
    id: prod.id,
    sku: prod.sku,
    nombre: prod.name,
    categoria: prod.category,
    unidad: prod.unit,
    cantidadReal: prod.realStock ?? 0,
    cantidadDisponible: prod.availableStock ?? 0,
    cantidadReservada: prod.reservedStock ?? 0,
    stockMinimo: prod.minStock ?? 0,
    costoUnitarioCop: prod.costPriceCOP ?? 0,
    costoUnitarioUsd: prod.costPriceUSD ?? 0,
    bodegaNombre: prod.locationName || '',
    estanteNombre: prod.shelf || '',
    ...(prod.technicalDataSheetUrl ? { fichaTecnicaUrl: prod.technicalDataSheetUrl } : {}),
    ...(prod.safetyDataSheetUrl ? { msdsUrl: prod.safetyDataSheetUrl } : {}),
    ...((prod as any).photoUrl ? { fotoUrl: (prod as any).photoUrl } : {}),
    ...(prod.calibracionCertificadoUrl || (prod as any).calibrationCertificateUrl
      ? { certificadoCalibracionUrl: prod.calibracionCertificadoUrl || (prod as any).calibrationCertificateUrl }
      : {}),
    ...(prod.purchaseDate ? { fechaCompra: prod.purchaseDate } : {}),
    ...((prod as any).calibrationExpiry ? { venceCalibracion: (prod as any).calibrationExpiry } : {}),
    ...((prod as any).fichaTecnicaStoragePath ? { fichaTecnicaStoragePath: (prod as any).fichaTecnicaStoragePath } : {}),
    ...((prod as any).msdsStoragePath ? { msdsStoragePath: (prod as any).msdsStoragePath } : {}),
    ...((prod as any).fotoStoragePath ? { fotoStoragePath: (prod as any).fotoStoragePath } : {}),
    ...((prod as any).certificadoCalibracionStoragePath ? { certificadoCalibracionStoragePath: (prod as any).certificadoCalibracionStoragePath } : {}),
    actualizadoEn: new Date().toISOString(),
  }));
}

export function productoFromFirestore(raw: Record<string, any>): Product {
  return {
    ...(raw as any),
    id: String(raw.id || ''),
    sku: String(raw.sku || raw.codigo || ''),
    name: String(raw.nombre || raw.name || ''),
    category: (raw.categoria || raw.category || 'Repuestos y Componentes') as Product['category'],
    unit: String(raw.unidad || raw.unit || 'unid'),
    realStock: Number(raw.stockFisico ?? raw.cantidadReal ?? raw.realStock ?? raw.stockReal ?? 0),
    availableStock: Number(raw.stockDisponible ?? raw.cantidadDisponible ?? raw.availableStock ?? raw.stockFisico ?? raw.cantidadReal ?? raw.realStock ?? 0),
    reservedStock: Number(raw.stockReservado ?? raw.cantidadReservada ?? raw.reservedStock ?? 0),
    minStock: Number(raw.stockMinimo ?? raw.minStock ?? 0),
    costPriceCOP: Number(raw.costoUnitarioCop ?? raw.costPriceCOP ?? 0),
    costPriceUSD: Number(raw.costoUnitarioUsd ?? raw.costPriceUSD ?? 0),
    locationName: String(raw.bodegaNombre || raw.locationName || ''),
    shelf: String(raw.estanteNombre || raw.shelf || ''),
    ...(raw.fichaTecnicaUrl || raw.technicalDataSheetUrl
      ? { technicalDataSheetUrl: String(raw.fichaTecnicaUrl || raw.technicalDataSheetUrl) }
      : {}),
    ...(raw.msdsUrl || raw.safetyDataSheetUrl
      ? { safetyDataSheetUrl: String(raw.msdsUrl || raw.safetyDataSheetUrl) }
      : {}),
    ...(raw.fotoUrl || raw.photoUrl ? { photoUrl: String(raw.fotoUrl || raw.photoUrl) } : {}),
    ...(raw.certificadoCalibracionUrl || raw.calibrationCertificateUrl
      ? { calibrationCertificateUrl: String(raw.certificadoCalibracionUrl || raw.calibrationCertificateUrl) }
      : {}),
    ...(raw.fechaCompra || raw.purchaseDate ? { purchaseDate: String(raw.fechaCompra || raw.purchaseDate) } : {}),
    ...(raw.vigenciaCalibracion || raw.venceCalibracion || raw.calibrationExpiry
      ? { calibrationExpiry: String(raw.vigenciaCalibracion || raw.venceCalibracion || raw.calibrationExpiry) }
      : {}),
  };
}