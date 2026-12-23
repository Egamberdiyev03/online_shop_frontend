import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ChoiceTile {
  value: string;
  title: string;
  hint: string;
  icon: string;
}

/** Yonma-yon turgan ixcham tanlovlar: ikonka matn yonida (bittasi tanlanadi). */
@Component({
  selector: 'app-choice-tiles',
  standalone: true,
  imports: [CommonModule],
  template: `
    <fieldset>
      <legend>{{ legend }}</legend>
      <div class="options">
        <label *ngFor="let option of options" [class.selected]="value === option.value">
          <input
            type="radio"
            [name]="name"
            [value]="option.value"
            [checked]="value === option.value"
            (change)="valueChange.emit(option.value)"
          />
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path [attr.d]="option.icon" />
          </svg>
          <span class="text">
            <strong>{{ option.title }}</strong>
            <small>{{ option.hint }}</small>
          </span>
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
      margin-bottom: 0.5rem;
      font-size: 1rem;
      font-weight: 700;
    }
    .options {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 0.5rem;
    }
    label {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 3rem;
      padding: 0.375rem 0.5rem 0.375rem 0.625rem;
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
    svg {
      flex-shrink: 0;
    }
    .text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    strong {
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
export class ChoiceTilesComponent {
  @Input({ required: true }) legend!: string;
  @Input({ required: true }) name!: string;
  @Input({ required: true }) options!: ChoiceTile[];
  @Input() value: string | null = null;
  @Output() valueChange = new EventEmitter<string>();
}
