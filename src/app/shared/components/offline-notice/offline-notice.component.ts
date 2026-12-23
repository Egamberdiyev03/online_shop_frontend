import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PwaService } from '../../../core/services/pwa.service';

/** Internet yo'qligida sahifa tepasida turadigan ingichka xabar. */
@Component({
  selector: 'app-offline-notice',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!pwa.isOnline()) {
      <p class="offline-notice" role="status">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.58 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" />
        </svg>
        Internet yo'q. Ayrim ma'lumotlar eskirgan bo'lishi mumkin.
      </p>
    }
  `,
  styles: [`
    .offline-notice {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-4);
      background: var(--warning-bg);
      color: var(--warning-text);
      font-size: 0.8125rem;
      font-weight: var(--weight-semibold);
    }

    svg { flex-shrink: 0; }
  `]
})
export class OfflineNoticeComponent {
  pwa = inject(PwaService);
}
