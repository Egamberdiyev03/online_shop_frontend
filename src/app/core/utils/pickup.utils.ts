/** Olib ketish buyurtmasi serverda alohida belgiga ega emas: savat shu matnni manzil va to'lov izohiga yozadi. */
export const PICKUP_LABEL = 'Filialdan borib olish (Pickup)';

export function isPickupOrder(order?: { deliveryAddress?: string | null } | null): boolean {
  return !!order?.deliveryAddress?.trim().startsWith(PICKUP_LABEL);
}

/** To'lov filialda qilinadi (serverda "Cash" bo'lib turadi, lekin pulni kuryer yig'maydi). */
export function isPaidAtBranch(
  payment?: { paymentMethod?: string; transactionNote?: string } | null,
  order?: { deliveryAddress?: string | null } | null
): boolean {
  if (payment?.paymentMethod !== 'Cash') return false;
  return order?.deliveryAddress
    ? isPickupOrder(order)
    : !!payment.transactionNote?.trim().startsWith(PICKUP_LABEL);
}
