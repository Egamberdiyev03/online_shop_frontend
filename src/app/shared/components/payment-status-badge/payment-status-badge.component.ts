import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaymentStatus, PaymentStatusLabels } from '../../../core/models/payment.model';

@Component({
  selector: 'app-payment-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span 
      class="payment-badge" 
      [ngClass]="'status-' + statusClass"
      [class.badge-sm]="size === 'sm'"
    >
      <span *ngIf="showDot" class="status-dot"></span>
      <span class="status-text">{{ label }}</span>
    </span>
  `,
  styles: [`
    .payment-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.3rem 0.675rem;
      font-size: 0.775rem;
      font-weight: 700;
      border-radius: 9999px;
      letter-spacing: 0.015em;
      line-height: 1.2;
      transition: all 0.2s ease;
      white-space: nowrap;
    }

    .badge-sm {
      padding: 0.175rem 0.5rem;
      font-size: 0.7rem;
    }

    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .status-dot { background-color: currentColor; }

    .status-pending { color: var(--warning-text); background-color: var(--warning-bg); }
    .status-completed { color: var(--success-text); background-color: var(--success-bg); }
    .status-failed { color: var(--danger-text); background-color: var(--danger-bg); }
    .status-refunded { color: var(--info-text); background-color: var(--info-bg); }
    .status-cancelled,
    .status-unknown { color: var(--text-muted); background-color: var(--bg-subtle); }
  `]
})
export class PaymentStatusBadgeComponent {
  @Input() status: PaymentStatus | number = PaymentStatus.Pending;
  @Input() size: 'sm' | 'md' = 'md';
  @Input() showDot = true;

  get statusClass(): string {
    switch (Number(this.status)) {
      case PaymentStatus.Pending: return 'pending';
      case PaymentStatus.Completed: return 'completed';
      case PaymentStatus.Failed: return 'failed';
      case PaymentStatus.Refunded: return 'refunded';
      case PaymentStatus.Cancelled: return 'cancelled';
      default: return 'unknown';
    }
  }

  get label(): string {
    const item = PaymentStatusLabels[Number(this.status) as PaymentStatus];
    return item ? item.label : "Noma'lum";
  }
}
