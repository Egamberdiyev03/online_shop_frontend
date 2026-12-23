import { Component, Input } from '@angular/core';
import { SkeletonComponent } from '../../../../../shared/components/skeleton/skeleton.component';

/** Buyurtmalar yuklanayotganda karta shaklidagi skelet. */
@Component({
  selector: 'app-orders-skeleton',
  standalone: true,
  imports: [SkeletonComponent],
  template: `
    <span class="sr-only" role="status">Buyurtmalar yuklanmoqda...</span>
    @for (card of cards; track $index) {
      <div class="sk-card" aria-hidden="true">
        <div class="sk-row">
          <app-skeleton width="140px" height="22px" />
          <app-skeleton width="92px" height="24px" />
        </div>
        @if (!compact) {
          <app-skeleton height="6px" />
          <app-skeleton variant="text" [count]="3" />
          <app-skeleton height="44px" />
        }
      </div>
    }
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: var(--space-4); }

    .sk-card {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      padding: var(--space-4);
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }

    .sk-row { display: flex; justify-content: space-between; }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `]
})
export class OrdersSkeletonComponent {
  @Input() compact = false;

  get cards(): unknown[] {
    return Array.from({ length: this.compact ? 5 : 3 });
  }
}
