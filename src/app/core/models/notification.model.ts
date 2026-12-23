export type NotificationType =
  | 'OrderCreated'
  | 'OrderConfirmed'
  | 'OrderReady'
  | 'OrderOnTheWay'
  | 'OrderCompleted'
  | 'OrderCancelled'
  | 'NewBranchOrder'
  | 'CourierAssigned'
  | 'CourierArrived'
  | 'HandoverToCourierReady'
  | 'HandedToCourier'
  | 'CourierIssueReported'
  | 'PaymentSucceeded'
  | 'PaymentFailed'
  | 'PaymentRefunded'
  | 'OrderPreparing'
  | 'OrderCancelledByCustomer'
  | 'OrderAssignedToCurier'
  | 'OrderUnassignedFromCurier'
  | 'OrderCancelledForCurier'
  | 'CurierAssigned'
  | 'CurierApplication'
  | 'CurierApproved'
  | 'CurierRejected'
  | 'CurierRejectedAssignment'
  | 'PaymentReceiptPending'
  | number;

export type NotificationPriority = 'Low' | 'Normal' | 'High' | number;
export type NotificationEntityType = 'Order' | 'Product' | 'Branch' | 'Curier' | number;

export interface NotificationDto {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  relatedEntityType?: NotificationEntityType | null;
  relatedEntityId?: number | null;
  priority: NotificationPriority;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationRequest {
  type: NotificationType;
  title: string;
  body: string;
  entityType?: NotificationEntityType | null;
  entityId?: number | null;
  branchId?: number | null;
  priority?: NotificationPriority;
  link?: string | null;
}

/**
 * Backenddan kelgan UTC sanani brauzerning mahalliy vaqtiga to'g'ri parse qiluvchi yordamchi funksiya.
 * Backend endi DateTime.UtcNow saqlagani uchun 'Z' yoki offsetni olib tashlamaymiz — brauzer
 * avtomatik ravishda mahalliy vaqtga (O'zbekistonda UTC+5) o'giradi.
 * Agar ISO stringda timezone ko'rsatilmagan bo'lsa, UTC deb qabul qilib 'Z' qo'shiladi.
 */
export function parseNotificationDate(dateStr: string | Date): Date {
  if (!dateStr) return new Date();
  if (dateStr instanceof Date) return dateStr;

  if (typeof dateStr === 'string') {
    const trimmed = dateStr.trim();
    const hasTimezone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed);
    const normalized = hasTimezone || !trimmed.includes('T') ? trimmed : `${trimmed}Z`;
    const d = new Date(normalized);
    if (!isNaN(d.getTime())) {
      return d;
    }
  }
  return new Date(dateStr);
}

/**
 * Vaqtni insonbop o'zbekcha formatda ko'rsatuvchi yordamchi funksiya
 */
export function formatNotificationTime(dateStr: string | Date): string {
  if (!dateStr) return '';
  const date = parseNotificationDate(dateStr);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  // 1 daqiqadan kam vaqt oldin (yoki kichik soat farqi tufayli -60 soniyagacha) bo'lsa
  if (diffSec < 60 && diffSec >= -60) {
    return 'Hozirgina';
  }

  // Agar vaqt baribir kelajakda bo'lib chiqsa
  if (diffSec < -60) {
    const h = date.getHours().toString().padStart(2, '0');
    const min = date.getMinutes().toString().padStart(2, '0');
    return `${h}:${min}`;
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} daqiqa oldin`;
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return `${diffHour} soat oldin`;
  }
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) {
    return `${diffDay} kun oldin`;
  }

  // Masalan: 29.10.2026 12:30
  const d = date.getDate().toString().padStart(2, '0');
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const y = date.getFullYear();
  const h = date.getHours().toString().padStart(2, '0');
  const min = date.getMinutes().toString().padStart(2, '0');
  return `${d}.${m}.${y} ${h}:${min}`;
}
