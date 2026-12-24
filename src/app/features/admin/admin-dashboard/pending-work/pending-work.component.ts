import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

export interface PendingWorkItem {
  label: string;
  /** null: hali yuklanmagan yoki yuklanmay qolgan */
  count: number | null;
  link: string;
  queryParams?: Params;
}

/** Boshqaruv paneli tepasidagi kutilayotgan ishlar. Har biri o'z ro'yxatini ochadi */
@Component({
  selector: 'app-pending-work',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="pw-title">Kutilayotgan ishlar</h2>
    <div class="pw-grid">
      @for (item of items(); track item.label) {
        <a class="pw-item" [class.has-work]="(item.count ?? 0) > 0" [routerLink]="item.link" [queryParams]="item.queryParams">
          <span class="pw-count">{{ item.count ?? '–' }}</span>
          <span class="pw-label">{{ item.label }}</span>
        </a>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      margin-bottom: 1.5rem;
    }
    .pw-title {
      margin: 0 0 0.75rem;
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-main);
    }
    .pw-grid {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 0.75rem;
    }
    .pw-item {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-height: 84px;
      padding: 0.875rem 1rem;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--bg-card);
      color: var(--text-muted);
      text-decoration: none;
    }
    .pw-item:hover { border-color: var(--primary); }
    .pw-item:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    .pw-count {
      font-size: 1.625rem;
      font-weight: 800;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    .pw-label {
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.3;
    }
    .has-work {
      background: var(--primary-light);
      border-color: var(--primary);
      color: var(--text-main);
    }
    @media (max-width: 480px) {
      .pw-grid { gap: 0.5rem; }
      .pw-item { padding: 0.75rem; }
    }
  `]
})
export class PendingWorkComponent {
  items = input.required<PendingWorkItem[]>();
}
