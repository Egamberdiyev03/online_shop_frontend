import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Ma'lumot yuklanmaganda ko'rinadigan holat, "Qayta urinish" tugmasi bilan. */
@Component({
  selector: 'app-error-state',
  standalone: true,
  template: `
    <div class="error-state" role="alert">
      <span class="error-state-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </span>
      <h3 class="error-state-title">{{ title }}</h3>
      @if (description) {
        <p class="error-state-desc">{{ description }}</p>
      }
      @if (retryText) {
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="retrying"
          [attr.aria-busy]="retrying"
          (click)="retry.emit()"
        >
          {{ retryText }}
        </button>
      }
    </div>
  `,
  styles: [`
    .error-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: var(--space-10) var(--space-6);
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }

    .error-state-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      margin-bottom: var(--space-4);
      border-radius: 50%;
      background: var(--danger-bg);
      color: var(--danger-text);
    }

    .error-state-icon svg {
      width: 28px;
      height: 28px;
    }

    .error-state-title {
      font-size: var(--text-lg);
      font-weight: var(--weight-bold);
      color: var(--text-main);
    }

    .error-state-desc {
      max-width: 360px;
      margin-top: var(--space-1);
      font-size: var(--text-sm);
      color: var(--text-muted);
    }

    .btn {
      min-height: var(--touch-target);
      margin-top: var(--space-5);
    }
  `]
})
export class ErrorStateComponent {
  @Input() title = "Ma'lumotni yuklab bo'lmadi";
  @Input() description = "Internet aloqasini tekshirib, qayta urinib ko'ring.";
  /** Bo'sh qator berilsa tugma ko'rinmaydi */
  @Input() retryText = 'Qayta urinish';
  @Input() retrying = false;
  @Output() retry = new EventEmitter<void>();
}
