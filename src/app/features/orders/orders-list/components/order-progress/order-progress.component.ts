import { Component, Input } from '@angular/core';
import { OrderStatus, OrderStatusLabels, parseOrderStatus } from '../../../../../core/models/order.model';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

const STEPS: { status: OrderStatus; hint: string }[] = [
  { status: OrderStatus.Pending, hint: 'Buyurtma olindi' },
  { status: OrderStatus.Confirmed, hint: 'Omborga uzatildi' },
  { status: OrderStatus.AssignedToCourier, hint: 'Kuryerga biriktirildi' },
  { status: OrderStatus.Shipped, hint: 'Kuryer yo‘lda' },
  { status: OrderStatus.Delivered, hint: 'Mijoz qabul qildi' }
];

/** Buyurtma bosqichi: bitta aniq matn va 5 bo'lakli chiziq (tor ekranga ham sig'adi). */
@Component({
  selector: 'app-order-progress',
  standalone: true,
  imports: [LineIconComponent],
  template: `
    @if (stepIndex < 0) {
      <p class="stopped">
        <app-line-icon name="alert" [size]="18" />
        {{ label }}
      </p>
    } @else {
      <div class="text">
        <strong>{{ steps[stepIndex].hint }}</strong>
        <span>{{ stepIndex + 1 }}/{{ steps.length }}-bosqich</span>
      </div>
      <div class="bar" role="img" [attr.aria-label]="label + ', ' + steps.length + ' bosqichdan ' + (stepIndex + 1) + '-bosqich'">
        @for (step of steps; track step.status; let i = $index) {
          <span [class.done]="i < stepIndex || isDelivered" [class.current]="i === stepIndex && !isDelivered"></span>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .text {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: var(--space-3);
      margin-bottom: var(--space-2);
      font-size: var(--text-sm);
    }

    .text strong { font-weight: var(--weight-semibold); color: var(--text-main); }
    .text span { font-size: var(--text-xs); color: var(--text-light); white-space: nowrap; }

    .bar { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--space-1); }

    .bar span {
      height: 6px;
      border-radius: var(--radius-full);
      background: var(--border);
      transition: background var(--duration-base) var(--ease-out);
    }

    .bar .done { background: var(--success); }
    .bar .current { background: var(--primary); }

    .stopped {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--danger-bg);
      color: var(--danger-text);
      font-size: var(--text-sm);
      font-weight: var(--weight-semibold);
    }
  `]
})
export class OrderProgressComponent {
  @Input({ required: true }) status!: OrderStatus;

  readonly steps = STEPS;

  get stepIndex(): number {
    const status = parseOrderStatus(this.status);
    return STEPS.findIndex(step => step.status === status);
  }

  get isDelivered(): boolean {
    return parseOrderStatus(this.status) === OrderStatus.Delivered;
  }

  get label(): string {
    return OrderStatusLabels[parseOrderStatus(this.status)]?.label ?? "Noma'lum";
  }
}
