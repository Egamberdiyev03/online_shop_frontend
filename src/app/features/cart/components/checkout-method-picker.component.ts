import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type CheckoutMode = 'cash_delivery' | 'card' | 'pickup';

/** Qabul qilish va to'lov usuli: uchta yirik tanlov bitta qatorda. */
@Component({
  selector: 'app-checkout-method-picker',
  standalone: true,
  imports: [CommonModule],
  template: `
    <fieldset>
      <legend>Qabul qilish va to'lov usuli</legend>
      <div class="options">
        <label *ngFor="let option of options" [class.selected]="mode === option.value">
          <input
            type="radio"
            name="checkoutMode"
            [value]="option.value"
            [checked]="mode === option.value"
            (change)="modeChange.emit(option.value)"
          />
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path [attr.d]="option.icon" />
          </svg>
          <strong>{{ option.title }}</strong>
          <small>{{ option.hint }}</small>
        </label>
      </div>
    </fieldset>
  `,
  styles: [`
    fieldset {
      min-width: 0;
      border: 0;
    }
    legend {
      margin-bottom: 0.75rem;
      font-size: 1rem;
      font-weight: 700;
    }
    .options {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.5rem;
    }
    label {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.125rem;
      padding: 0.75rem 0.25rem;
      text-align: center;
      color: var(--text-muted);
      border: 1.5px solid var(--border);
      border-radius: var(--radius-lg);
      cursor: pointer;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }
    label.selected {
      color: var(--text-main);
      border-color: var(--primary);
      background: var(--primary-light);
    }
    label:has(input:focus-visible) {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
    strong {
      margin-top: 0.25rem;
      font-size: 0.8125rem;
      font-weight: 700;
      line-height: 1.2;
      color: var(--text-main);
    }
    small {
      font-size: 0.75rem;
      line-height: 1.25;
      color: var(--text-muted);
    }
  `]
})
export class CheckoutMethodPickerComponent {
  @Input({ required: true }) mode!: CheckoutMode;
  @Output() modeChange = new EventEmitter<CheckoutMode>();

  readonly options: { value: CheckoutMode; title: string; hint: string; icon: string }[] = [
    {
      value: 'cash_delivery',
      title: 'Yetkazish',
      hint: 'Naqd pul',
      icon: 'M2 6h12v10H2zM14 9h4l4 4v3h-8M8.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z'
    },
    {
      value: 'card',
      title: 'Karta',
      hint: 'Chek yuklab',
      icon: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20M6 15h4'
    },
    {
      value: 'pickup',
      title: 'Olib ketish',
      hint: 'Filialdan',
      icon: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5'
    }
  ];
}
