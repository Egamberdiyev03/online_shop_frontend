/**
 * Savatdagi yakuniy tanlov:
 * - cash_delivery: yetkazish, kuryerga naqd
 * - card: yetkazish, karta orqali (chek bilan)
 * - pickup: filialdan olib ketish, to'lov filialda
 */
export type CheckoutMode = 'cash_delivery' | 'card' | 'pickup';
