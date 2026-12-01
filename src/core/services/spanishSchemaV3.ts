import type { User } from '../../types';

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
  cotizaciones: 'cotizaciones',
  contratos: 'contratos',
  proyectos: 'proyectos',
  registroHoras: 'registro_horas',
  productos: 'productos',
  bodegas: 'bodegas',
  saldosInventario: 'saldos_inventario',
  movimientosKardex: 'movimientos_kardex',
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
  usuario: Partial<User> & { colaboradorId?: string; codigoUsuario?: string },
  colaborador?: Record<string, any> & { fotoUrl?: string; photoUrl?: string; cedula?: string }
): User {
  const pickStr = (...vals: Array<string | undefined | null>): string => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };

  const name = pickStr(colaborador?.name, usuario.name, 'Usuario Inteckno');
  const photoUrl = pickStr(colaborador?.photoUrl, colaborador?.fotoUrl, usuario.photoUrl);

  return {
    ...(usuario as User),
    id: pickStr(usuario.id, colaborador?.userId, 'USR-001'),
    name,
    email: pickStr(usuario.email, colaborador?.email).toLowerCase(),
    role: (usuario.role || 'tecnico_stc') as User['role'],
    roleLabel: pickStr(usuario.roleLabel, colaborador?.position, String(usuario.role || 'Colaborador Inteckno')),
    position: pickStr(usuario.position, colaborador?.position),
    department: pickStr(colaborador?.department, usuario.department, 'Operaciones'),
    phone: pickStr(colaborador?.phone, usuario.phone),
    photoUrl: photoUrl || undefined,
    avatar: pickStr(usuario.avatar, name.slice(0, 2).toUpperCase(), 'US'),
    avatarColor: pickStr(usuario.avatarColor, '#19679E'),
    nationalId: pickStr(usuario.nationalId, colaborador?.cedula),
    birthDate: pickStr(usuario.birthDate, (colaborador as any)?.birthDate) || undefined,
    bloodType: pickStr(usuario.bloodType, (colaborador as any)?.bloodType) || undefined,
    address: pickStr(usuario.address, (colaborador as any)?.address) || undefined,
    city: pickStr(usuario.city, (colaborador as any)?.city) || undefined,
    employeeId: pickStr(usuario.employeeId, usuario.colaboradorId, colaborador?.id) || undefined,
    competencies: Array.isArray(usuario.competencies) && usuario.competencies.length > 0 ? usuario.competencies : [],
    hseqStatus: usuario.hseqStatus || 'valid',
    hseqExpiresAt: usuario.hseqExpiresAt || '',
    canWorkHeights: Boolean(usuario.canWorkHeights ?? colaborador?.canWorkHeights),
    certifications: Array.isArray(usuario.certifications) ? usuario.certifications : [],
    isActive: usuario.isActive !== false && colaborador?.status !== 'Inactivo',
    accountStatus: usuario.accountStatus || 'activa',
  };
}
