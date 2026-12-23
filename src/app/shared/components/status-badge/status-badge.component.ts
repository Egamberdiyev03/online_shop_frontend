import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OrderStatus, OrderStatusLabels, parseOrderStatus } from '../../../core/models/order.model';

const STATUS_TONES: Record<number, string> = {
  [OrderStatus.Pending]: 'warning',
  [OrderStatus.Confirmed]: 'info',
  [OrderStatus.AssignedToCourier]: 'violet',
  [OrderStatus.Shipped]: 'violet',
  [OrderStatus.Delivered]: 'success',
  [OrderStatus.Cancelled]: 'danger',
  [OrderStatus.DeliveryFailed]: 'danger'
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="badge" [ngClass]="'tone-' + tone">
      <span class="status-dot" aria-hidden="true"></span>
      {{ label }}
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.25rem 0.625rem;
      font-size: 0.75rem;
      font-weight: 700;
      border-radius: var(--radius-full);
      letter-spacing: 0.02em;
      color: var(--badge-text);
      background: var(--badge-bg);
    }
    .tone-warning { --badge-bg: var(--warning-bg); --badge-text: var(--warning-text); }
    .tone-info { --badge-bg: var(--info-bg); --badge-text: var(--info-text); }
    .tone-violet { --badge-bg: var(--violet-bg); --badge-text: var(--violet-text); }
    .tone-success { --badge-bg: var(--success-bg); --badge-text: var(--success-text); }
    .tone-danger { --badge-bg: var(--danger-bg); --badge-text: var(--danger-text); }
    .tone-neutral { --badge-bg: var(--bg-subtle); --badge-text: var(--text-muted); }
    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
  `]
})
export class StatusBadgeComponent {
  @Input() status: any = OrderStatus.Pending;
  @Input() showIcon = true;

  get label(): string {
    return OrderStatusLabels[parseOrderStatus(this.status)]?.label ?? "Noma'lum";
  }

  get tone(): string {
    return STATUS_TONES[parseOrderStatus(this.status)] ?? 'neutral';
  }
}
