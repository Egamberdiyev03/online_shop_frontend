import { Component, Input } from '@angular/core';
import { Order, OrderStatus, parseOrderStatus } from '../../../../../core/models/order.model';
import { PaymentStatus, parsePaymentStatus } from '../../../../../core/models/payment.model';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';
import type { OrdersListComponent } from '../../orders-list.component';

/** To'lov holati yorlig'i va rad etish sababi. */
@Component({
  selector: 'app-order-payment-status',
  standalone: true,
  imports: [LineIconComponent],
  template: `
    <span [class]="'pill ' + tone">
      <app-line-icon name="card" [size]="14" />
      {{ vm.getOrderPaymentBadge(order).label }}
    </span>
    @if (showReason && vm.isPaymentFailed(payment) && payment?.rejectionReason) {
      <p class="reason">Sabab: {{ payment?.rejectionReason }}</p>
    }
  `,
  styles: [`
    :host { display: block; }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: var(--space-1) 0.625rem;
      border-radius: var(--radius-full);
      font-size: var(--text-xs);
      font-weight: var(--weight-bold);
      background: var(--bg-subtle);
      color: var(--text-muted);
    }

    .warning { background: var(--warning-bg); color: var(--warning-text); }
    .success { background: var(--success-bg); color: var(--success-text); }
    .danger { background: var(--danger-bg); color: var(--danger-text); }

    .reason { margin-top: var(--space-1); font-size: var(--text-sm); color: var(--danger-text); }
  `]
})
export class OrderPaymentStatusComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;
  @Input() showReason = true;

  get payment() {
    return this.vm.orderPayments.get(this.order.id);
  }

  get tone(): string {
    if (!this.payment) {
      const status = parseOrderStatus(this.order.status);
      return status === OrderStatus.Cancelled || status === OrderStatus.DeliveryFailed ? 'neutral' : 'warning';
    }
    switch (parsePaymentStatus(this.payment.status)) {
      case PaymentStatus.Pending: return 'warning';
      case PaymentStatus.Completed: return 'success';
      case PaymentStatus.Failed: return 'danger';
      default: return 'neutral';
    }
  }
}
