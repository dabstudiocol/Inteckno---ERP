# Reglas Permanentes de Arquitectura — Inteckno S.A.S. ERP (Esquema Español V3)

1. **100 % Español en Firestore (`COLECCIONES_V3` y `SUBCOLECCIONES_PROYECTO_V3`):**
   - Prohibido crear colecciones, subcolecciones o campos nuevos en inglés (`users`, `projects`, `partners`, `employees`, `exchange_rates`, `counters`, `user_directory`, etc.). Todo debe usar exclusivamente las constantes de `src/core/services/spanishSchemaV3.ts` (`COLECCIONES_V3`).
2. **Fuente Única de Verdad (SSOT) y Cero Duplicación entre Colecciones:**
   - **`usuarios/{uid}`**: Solo identidad de acceso TI (`uid`, `codigoUsuario`, `colaboradorId`, `correo`, `rol`, `rolEtiqueta`, `estadoCuenta`, `activo`). Nunca duplicar datos personales, salario ni HSEQ aquí.
   - **`colaboradores/COL-<cedula>`**: Única ficha maestra de la persona (`nombre`, `cedula`, `correo`, `telefono`, `fotoUrl`, `direccion`, `ciudad`, `fechaNacimiento`, `grupoSanguineo`, `cargo`, `area`, `tipoContrato`, `salario`, `contactoEmergenciaNombre`, `contactoEmergenciaTelefono`, `trabajoAlturas`, `estadoHseq`, `venceHseq`, `certificaciones`, `competencias`). Tanto el **Sidebar**, **Mi Perfil** como **Talento Humano** leen y escriben sobre esta misma fuente.
   - **`terceros` (`TER-...`)**: Única fuente de clientes y proveedores; **`oportunidades` (`OPP-...`)** y **`proyectos` (`PRY-...`)** referencian `terceroId` y `responsableId` (`COL-...`).
   - **`productos` (`PROD-...`)** y **`saldos_inventario` (`BOD-...__PROD-...`)**: Catálogo único y existencias por bodega; **`movimientos_kardex`**, **`requisiciones`**, **`ordenes_compra`** y **`remisiones`** referencian `productoId`, `bodegaId` y `proyectoId`.
   - **`configuracion_erp`**: Centraliza parámetros, tasas de cambio (`tasas_cambio`) y consecutivos (`consecutivos`) sin colecciones sueltas.
3. **Reactividad Real UI ⇄ Firestore:**
   - Ningún módulo puede congelar valores placeholder (`"Usuario Inteckno"`, `#00668F`, campos vacíos) cuando Firestore hidrata documentos asíncronos. Todo formulario y vista debe reaccionar en tiempo real a los cambios del store global (`erpStore.tsx`).
4. **Cero Datos Mock / Semilla en `INITIAL_STATE` o UI:**
   - Prohibido usar datos mock/semilla en `INITIAL_STATE` o UI; toda entidad y catálogo debe provenir exclusivamente de Firestore.
