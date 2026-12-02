import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BackButtonService } from '../../../core/services/back-button.service';

@Component({
  selector: 'app-back-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button
      type="button"
      class="back-btn"
      aria-label="Orqaga"
      title="Orqaga"
      (click)="onBack()"
    >
      <svg
        class="back-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
    </button>
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .back-btn {
      width: 44px;
      height: 44px;
      min-width: 44px;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      border: 1px solid var(--border, #e2e8f0);
      background: var(--bg-subtle, #f1f5f9);
      color: var(--text-main, #0f172a);
      cursor: pointer;
      transition: transform 0.15s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
      -webkit-tap-highlight-color: transparent;
      padding: 0;
    }

    .back-btn:hover {
      background: var(--primary-light, #eef2ff);
      border-color: var(--primary, #4f46e5);
      color: var(--primary, #4f46e5);
    }

    .back-btn:active {
      transform: scale(0.92);
    }

    .back-icon {
      width: 22px;
      height: 22px;
      display: block;
    }

    :host-context(body.dark-theme) .back-btn {
      background: #1e293b;
      border-color: #334155;
      color: #f8fafc;
    }

    :host-context(body.dark-theme) .back-btn:hover {
      background: #312e81;
      border-color: #6366f1;
      color: #a5b4fc;
    }
  `]
})
export class BackButtonComponent {
  private backButtonService = inject(BackButtonService);

  @Input() fallbackUrl?: string;

  onBack(): void {
    this.backButtonService.goBack(this.fallbackUrl);
  }
}
