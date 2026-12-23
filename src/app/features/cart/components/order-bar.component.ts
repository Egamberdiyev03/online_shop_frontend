import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Umumiy summa va asosiy tugma. Telefonda pastki menyu ustida doim ko'rinib turadi. */
@Component({
  selector: 'app-order-bar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="total" aria-live="polite">
      <small>{{ caption }}</small>
      <strong>{{ total | number:'1.0-0' }} so'm</strong>
    </div>
    <button type="button" class="btn btn-primary" [disabled]="busy" [attr.aria-busy]="busy" (click)="action.emit()">
      {{ label }}
    </button>
  `,
  styles: [`
    :host {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.625rem 0.875rem;
      background: var(--bg-card);
      border-top: 1px solid var(--border);
      border-radius: var(--radius-lg) var(--radius-lg) 0 0;
      box-shadow: 0 -6px 16px -6px rgba(15, 23, 42, 0.12);
    }
    .total {
      flex: 1 1 auto;
      min-width: 0;
    }
    small {
      display: block;
      font-size: 0.75rem;
      line-height: 1.3;
      color: var(--text-muted);
    }
    strong {
      font-size: 1.0625rem;
      font-weight: 800;
      line-height: 1.3;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .btn {
      flex: 0 1 auto;
      min-height: 48px;
      padding-inline: 1rem;
      font-size: 0.9375rem;
      font-weight: 700;
    }
    @media (max-width: 359px) {
      .btn {
        padding-inline: 0.75rem;
        font-size: 0.875rem;
      }
    }
  `]
})
export class OrderBarComponent implements OnInit, OnDestroy {
  @Input() total = 0;
  @Input() caption = 'Jami';
  @Input() label = 'Buyurtma berish';
  @Input() busy = false;
  @Output() action = new EventEmitter<void>();

  /** Bildirishnomalar buyurtma tugmasini yopib qo'ymasligi uchun ularni panel ustiga ko'taradi. */
  ngOnInit(): void {
    document.documentElement.style.setProperty('--toast-bottom-extra', '72px');
  }

  ngOnDestroy(): void {
    document.documentElement.style.removeProperty('--toast-bottom-extra');
  }
}
