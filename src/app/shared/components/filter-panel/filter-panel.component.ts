import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/** Telefonda filtrlarni yig'ib turadi. Kompyuterda filtrlar doim ochiq, sarlavha ko'rinmaydi */
@Component({
  selector: 'app-filter-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fp-head">
      <button type="button" class="fp-toggle" [attr.aria-expanded]="open()" (click)="open.set(!open())">
        <span class="fp-title">Filtrlar</span>
        @if (activeCount() > 0) {
          <span class="fp-count">{{ activeCount() }}</span>
        }
        <svg class="fp-arrow" [class.up]="open()" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      @if (activeCount() > 0) {
        <button type="button" class="fp-clear" (click)="cleared.emit()">Tozalash</button>
      }
    </div>
    <div class="fp-body" [class.open]="open()">
      <ng-content></ng-content>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .fp-head { display: none; }

    @media (max-width: 768px) {
      .fp-head {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .fp-toggle {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 44px;
        padding: 0;
        border: none;
        background: transparent;
        color: var(--text-main);
        font-size: 0.9375rem;
        font-weight: 700;
        cursor: pointer;
      }
      .fp-count {
        min-width: 22px;
        padding: 0.1rem 0.4rem;
        border-radius: 999px;
        background: var(--primary);
        color: #ffffff;
        font-size: 0.75rem;
        text-align: center;
      }
      .fp-arrow {
        margin-left: auto;
        color: var(--text-muted);
        transition: transform 0.2s ease;
      }
      .fp-arrow.up { transform: rotate(180deg); }
      .fp-clear {
        min-height: 44px;
        padding: 0 0.5rem;
        border: none;
        background: transparent;
        color: var(--danger-text);
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
      }
      .fp-body { display: none; }
      .fp-body.open {
        display: block;
        padding: 0.5rem 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-arrow { transition: none; }
    }
  `]
})
export class FilterPanelComponent {
  activeCount = input(0);
  cleared = output<void>();
  open = signal(false);
}
