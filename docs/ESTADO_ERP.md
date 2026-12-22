# Estado del ERP

Se actualiza en cada entrega. Último commit auditado: _por registrar_.

## Verificado en producción (según el manual V2; reconfirmar al tocar cada módulo)
- **Fase 1, Inventarios:** catálogo en `productos`, deduplicación, eliminar en escritorio con BORRAR, Vaciar Catálogo, Recepciones OC con inspección por ítem (Conforme / No Conforme), firma en `<canvas>` y herencia de OC.
- **Fase 2, Compras y Finanzas:** SOLPED (copia el precio de inventario sin alterarlo), Cuadro Comparativo, Órdenes de Compra, Matriz BD Compras, Reportes (cuadrícula 2x2, ISO 9001, Control Presupuestal), Centros de Costos, Cuentas por Pagar (CE, cuenta destino + DV, selector de facturas, bloqueo por segregación de funciones).
- **Operaciones (`EamOperationsModule.tsx`):** OT en `ordenes_trabajo` con Kanban/Tabla, candado HSEQ, horas con la fórmula `(salario * 1.52) / 210`, BOM con despacho/SOLPED, eliminación con BORRAR, Hoja de Ruta PDF.

## Por confirmar
- El factor 1.52: ¿es factor prestacional o recargo de ley? Validar con contabilidad.

## Pendiente
_(Escribir aquí las próximas fases y bugs conocidos, en orden de prioridad.)_
