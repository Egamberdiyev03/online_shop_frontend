import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CheckoutMode } from './checkout-mode';

/** Buyurtma qabul qilingach chiqadigan oyna. */
@Component({
  selector: 'app-order-success',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="modal-overlay" (click)="closed.emit()" (keydown.escape)="closed.emit()">
      <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="order-success-title" (click)="$event.stopPropagation()">
        <div class="check" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h2 id="order-success-title">Buyurtma qabul qilindi!</h2>
        <p>{{ messages[mode] }}</p>
        <p>Holatini "Buyurtmalar" bo'limida kuzatib borishingiz mumkin.</p>
        <div class="actions">
          <button type="button" class="btn btn-primary" (click)="viewOrders.emit()">Buyurtmalarni ko'rish</button>
          <button type="button" class="btn btn-secondary" (click)="continueShopping.emit()">Xaridni davom ettirish</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay {
      z-index: 1050;
    }
    .modal-content {
      max-width: 420px;
      padding: 2rem 1.25rem calc(1.25rem + var(--safe-bottom));
      text-align: center;
      background: var(--bg-card);
    }
    .check {
      width: 64px;
      height: 64px;
      margin: 0 auto 1rem;
      display: grid;
      place-items: center;
      border-radius: 50%;
      color: var(--success-text);
      background: var(--success-bg);
    }
    h2 {
      margin-bottom: 0.5rem;
      font-size: 1.25rem;
      font-weight: 800;
    }
    p {
      font-size: 0.9375rem;
      color: var(--text-muted);
    }
    .actions {
      display: grid;
      gap: 0.5rem;
      margin-top: 1.5rem;
    }
    .btn {
      min-height: 48px;
    }
  `]
})
export class OrderSuccessComponent {
  @Input({ required: true }) mode!: CheckoutMode;
  @Output() closed = new EventEmitter<void>();
  @Output() viewOrders = new EventEmitter<void>();
  @Output() continueShopping = new EventEmitter<void>();

  readonly messages: Record<CheckoutMode, string> = {
    cash_delivery: "Pulni buyurtma yetkazilganda kuryerga naqd topshirasiz.",
    card: "Chekingiz yuborildi. Admin tasdiqlagach, buyurtma manzilingizga yetkaziladi.",
    pickup: "Buyurtmani filialdan olib ketasiz va o'sha yerda naqd yoki plastik karta bilan to'laysiz."
  };
}
