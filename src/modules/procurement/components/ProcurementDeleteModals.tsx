import React from 'react';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { formatCOP } from '../../../core/services/trmService';
import type { InternalRequisition, Partner, PurchaseOrder } from '../../../types';

interface Props {
  poToDelete: PurchaseOrder | null;
  reqToDelete: InternalRequisition | null;
  supplierToDelete: Partner | null;
  onConfirmDeletePo: (id: string) => void;
  onConfirmDeleteReq: (id: string) => void;
  onConfirmDeleteSupplier: (id: string) => void;
  onCancelPo: () => void;
  onCancelReq: () => void;
  onCancelSupplier: () => void;
}

export const ProcurementDeleteModals: React.FC<Props> = ({
  poToDelete,
  reqToDelete,
  supplierToDelete,
  onConfirmDeletePo,
  onConfirmDeleteReq,
  onConfirmDeleteSupplier,
  onCancelPo,
  onCancelReq,
  onCancelSupplier,
}) => (
  <>
    <ConfirmDeleteModal
      isOpen={Boolean(poToDelete)}
      title="¿Eliminar Orden de Compra?"
      itemName={poToDelete ? `${poToDelete.orderNumber} - ${poToDelete.supplierName} (${formatCOP(poToDelete.totalAmountCOP)})` : ''}
      description="Esta acción retirará permanentemente la orden de compra del sistema y reversará sus costos."
      confirmText="Eliminar Orden"
      requireConfirmWord={true}
      confirmWord="BORRAR"
      onConfirm={() => {
        if (poToDelete) {
          onConfirmDeletePo(poToDelete.id);
          onCancelPo();
        }
      }}
      onCancel={onCancelPo}
    />

    <ConfirmDeleteModal
      isOpen={Boolean(reqToDelete)}
      title="¿Eliminar Requisición de Compra / SOLPED?"
      itemName={reqToDelete ? `${reqToDelete.reqNumber} - ${reqToDelete.projectName}` : ''}
      description="Esta acción eliminará permanentemente la requisición interna y sus ítems del flujo de compras."
      confirmText="Eliminar Requisición"
      requireConfirmWord={true}
      confirmWord="BORRAR"
      onConfirm={() => {
        if (reqToDelete) {
          onConfirmDeleteReq(reqToDelete.id);
          onCancelReq();
        }
      }}
      onCancel={onCancelReq}
    />

    <ConfirmDeleteModal
      isOpen={Boolean(supplierToDelete)}
      title="Eliminar Proveedor Homologado"
      itemName={supplierToDelete ? `${supplierToDelete.name} (NIT: ${supplierToDelete.taxId})` : ''}
      description="Esta acción retirará permanentemente al proveedor del catálogo de abastecimiento."
      confirmText="Eliminar Proveedor"
      requireConfirmWord={true}
      confirmWord="BORRAR"
      onConfirm={() => {
        if (supplierToDelete) {
          onConfirmDeleteSupplier(supplierToDelete.id);
          onCancelSupplier();
        }
      }}
      onCancel={onCancelSupplier}
    />
  </>
);
