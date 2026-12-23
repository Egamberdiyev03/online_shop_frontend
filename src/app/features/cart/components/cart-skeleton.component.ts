import { Component } from '@angular/core';

/** Savat yuklanayotganda haqiqiy joylashuvni takrorlaydigan skelet. */
@Component({
  selector: 'app-cart-skeleton',
  standalone: true,
  template: `
    <div role="status">
      <span class="sr">Savat yuklanmoqda...</span>
      <div class="panel" aria-hidden="true">
        @for (row of [1, 2]; track row) {
          <div class="row">
            <span class="skeleton thumb"></span>
            <div class="lines">
              <span class="skeleton line"></span>
              <span class="skeleton stepper"></span>
            </div>
          </div>
        }
      </div>
      <div class="panel methods" aria-hidden="true">
        @for (tile of [1, 2, 3]; track tile) {
          <span class="skeleton tile"></span>
        }
      </div>
    </div>
  `,
  styles: [`
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .panel {
      margin-bottom: 0.75rem;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }
    .row {
      display: flex;
      gap: 0.75rem;
      padding: 0.875rem;
    }
    .row + .row {
      border-top: 1px solid var(--border);
    }
    .skeleton {
      display: block;
    }
    .thumb {
      flex: none;
      width: 72px;
      height: 72px;
      border-radius: var(--radius-lg);
    }
    .lines {
      flex: 1;
    }
    .line {
      width: 70%;
      height: 16px;
      margin: 0.25rem 0 1.125rem;
    }
    .stepper {
      width: 116px;
      height: 44px;
      border-radius: var(--radius-lg);
    }
    .methods {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.5rem;
      padding: 0.875rem;
    }
    .tile {
      height: 88px;
      border-radius: var(--radius-lg);
    }
  `]
})
export class CartSkeletonComponent {}
