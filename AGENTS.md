# Inteckno ERP: reglas permanentes

Aplican a TODO agente que trabaje en este repositorio. El estado del avance está en `docs/ESTADO_ERP.md`: léelo antes de empezar cualquier tarea.

## 1. Contexto
- Empresa: Inteckno S.A.S. Sistemas de transporte por cable (STC / teleféricos) y ensayos no destructivos (END/MRT).
- Producción: https://inteckno.web.app
- Stack: React 19, TypeScript, Tailwind, Firebase Auth, Cloud Firestore, Firebase Storage.
- Rama de desarrollo: `radiant_wave_darts_11h20`.

## 2. Prohibiciones
- No modificar `src/modules/commercial/**`, `src/core/services/contractService.ts` ni `src/core/storage/domains/commercialSlice.ts`. Si una tarea lo requiere, detente y pregunta.
- No usar datos ficticios en la interfaz, en `INITIAL_STATE` ni en Firestore. Una lista vacía (`[]`) es un estado válido.
- No probar ni desplegar en localhost. Se valida en producción.
- No escribir contraseñas, tokens ni llaves en código, documentos, prompts o commits.
- No usar `CustomEvent` ni `setTimeout` para comunicar módulos.
- No crear ni escribir colecciones en inglés (`erp_products`, `users`, `projects`, `partners`, `employees`).

## 3. Interfaz
- Español de Colombia, sin anglicismos: Código de Artículo (SKU), Existencias (Stock), Panel de Control (Dashboard), Ventana Emergente (Modal), Hoja de Horas (Timesheet), END (NDT).
- Formularios limpios: texto en `''`, números en `0` con `value={val || ''}` y `placeholder="0"`, selectores sin preselección.
- Documentos aprobados, recibidos o pagados se anulan (con motivo y usuario), no se borran. Para lo que sí se puede eliminar: `ConfirmDeleteModal` con `requireConfirmWord={true}` (escribir BORRAR).
- `CreatableSelect`: botón X para limpiar y filtro en tiempo real. Nunca `isClearable={false}`.
- Dinero siempre con `formatCOP` ($ 1.863.900), también debajo de inputs numéricos editables.
- Tablas: cabecera `#0B1E38` con texto blanco, `table-fixed`, sin fila de totales cuando `length <= 1`.
- Ventanas emergentes: `max-w-2xl` o `max-w-6xl`, `max-h-[90vh] overflow-hidden`, cuerpo `overflow-y-auto flex-1`.
- Todo cambio se aplica en escritorio Y móvil.

## 4. Datos y Firebase
- Usar siempre `COLECCIONES_V3.*` de `src/core/services/spanishSchemaV3.ts` para crear, leer, editar y eliminar.
- Guardado con `async/await` y `try/catch`; si falla, `notify('urgent', ...)`. Nunca mostrar "Guardado" antes de que Firestore confirme.
- Sin `undefined` en los payloads. `JSON.parse(JSON.stringify(x))` sirve solo para datos planos: daña `Date`, `Timestamp` y `serverTimestamp()`. Si hay alguno, limpia los `undefined` sin serializar.
- Con `onSnapshot`, deduplicar por `id`: `[nuevo, ...prev.filter(x => x.id !== nuevo.id)]`.
- Cada colección nueva necesita su `match` en `firestore.rules`. Cada carpeta nueva de Storage necesita su `match` en `storage.rules`.
- Reglas: lectura, escritura y borrado solo autenticados (nunca `if true`). Storage: solo PDF o imagen menor de 15 MB.
- La URL de un archivo subido (`res.urlArchivo`) se guarda en Firestore y tiene enlace visible.

- Cada documento guarda el `id` de su origen. Consecutivos, existencias, aprobaciones y pagos se calculan con transacciones.
- Los cambios importantes registran quién, cuándo y el valor anterior.

## 5. Navegación
`navigateWithContext(modulo, accion, { id })` exige que el receptor:
1. Escuche esa acción exacta.
2. No pise `activeTab` con otro `useEffect` (por ejemplo, el de `initialTab`).
3. Abra o filtre el registro por `id` y solo después llame `clearNavigationContext()`.

## 6. Errores ya cometidos (no repetir)
- Escribir en `erp_products` y leer de `productos`: los datos desaparecían al recargar.
- Corregir `updateProduct` y olvidar `addProduct`.
- Agregar el botón eliminar solo en móvil.
- Usar la carpeta `cotizaciones_oc` sin regla en Storage.
- Navegar a un módulo sin receptor.
- Calcular distinto el mismo total en dos pantallas (PO-2026-002: $ 1.881.000 vs. $ 1.863.900). Un solo cálculo compartido para IVA, descuentos y retenciones.
- Mostrar métricas inventadas sin datos (OTIF 100 %, ISO 9001 90/100). Sin datos se muestra "Sin datos".
- Gráficos SVG con `hover` sin `pointer-events-none` (parpadeo).
- `window.print()` sobre modo oscuro (hojas en blanco).
- Auto-aprobación en 3-Way Match y N.° de factura en texto libre, que burlan la segregación de funciones.

## 7. Entrega de cambios
Antes de reportar "listo": `npx tsc --noEmit`, `npm run build`, commit, `git push origin radiant_wave_darts_11h20`, `npx firebase-tools deploy --only hosting` (agrega `firestore:rules` o `storage` si cambiaron). Reporta el hash del commit, los archivos tocados y lo que NO se hizo.
