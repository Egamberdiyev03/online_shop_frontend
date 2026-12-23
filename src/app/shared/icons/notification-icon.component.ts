import { Component, Input } from '@angular/core';
import { NotificationType } from '../../core/models/notification.model';
import { LineIconComponent, LineIconName } from './line-icon.component';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'violet';
type Visual = readonly [icon: LineIconName, tone: Tone];

const FALLBACK: Visual = ['bell', 'primary'];

/** Kalit: bildirishnoma turi. Server turni nom yoki raqam ko'rinishida yuborishi mumkin. */
const VISUALS: Record<string, Visual> = {};

function register(visual: Visual, ...types: (string | number)[]): void {
  types.forEach(type => (VISUALS[type] = visual));
}

register(['file', 'info'], 'OrderCreated', 1, 'OrderConfirmed', 2);
register(['box', 'warning'], 'OrderPreparing', 16, 'OrderReady', 3);
register(['truck', 'violet'], 'OrderOnTheWay', 4);
register(['check', 'success'], 'OrderCompleted', 5, 'CurierApproved', 23);
register(['close', 'danger'], 'OrderCancelled', 6, 'OrderCancelledByCustomer', 17, 'CurierRejected', 24);
register(['close', 'warning'], 'OrderUnassignedFromCurier', 19, 'OrderCancelledForCurier', 20, 'CurierRejectedAssignment', 25);
register(['bell', 'primary'], 'NewBranchOrder', 7);
register(
  ['bike', 'violet'],
  'CourierAssigned', 8, 'CourierArrived', 9, 'HandoverToCourierReady', 10, 'HandedToCourier', 11,
  'OrderAssignedToCurier', 18, 'CurierAssigned', 21
);
register(['note', 'info'], 'CurierApplication', 22);
register(['card', 'success'], 'PaymentSucceeded', 13);
register(['card', 'danger'], 'PaymentFailed', 14);
register(['refresh', 'info'], 'PaymentRefunded', 15);
register(['file', 'warning'], 'PaymentReceiptPending', 26);

/** Bildirishnoma turiga mos rangli ikonka */
@Component({
  selector: 'app-notification-icon',
  standalone: true,
  imports: [LineIconComponent],
  template: `<app-line-icon [name]="visual[0]" [size]="20" />`,
  host: { 'aria-hidden': 'true', '[class]': 'visual[1]' },
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: var(--radius-md);
      background: var(--primary-light);
      color: var(--primary-text);
    }

    :host(.success) { background: var(--success-bg); color: var(--success-text); }
    :host(.warning) { background: var(--warning-bg); color: var(--warning-text); }
    :host(.danger) { background: var(--danger-bg); color: var(--danger-text); }
    :host(.info) { background: var(--info-bg); color: var(--info-text); }
    :host(.violet) { background: var(--violet-bg); color: var(--violet-text); }
  `]
})
export class NotificationIconComponent {
  @Input({ required: true }) set type(value: NotificationType) {
    this.visual = VISUALS[String(value)] ?? FALLBACK;
  }

  visual: Visual = FALLBACK;
}
