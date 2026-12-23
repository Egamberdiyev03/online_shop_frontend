import { Component, Input } from '@angular/core';

/**
 * Yuklanish paytidagi joy egallovchi. O'lchami haqiqiy kontentga teng bo'lsa, sahifa sakramaydi.
 *
 *   <app-skeleton height="140px" />
 *   <app-skeleton variant="text" [count]="3" />
 *   <app-skeleton variant="circle" width="48px" />
 */
@Component({
  selector: 'app-skeleton',
  standalone: true,
  template: `
    @for (item of items; track $index) {
      <span
        class="skeleton"
        [class.text]="variant === 'text'"
        [class.circle]="variant === 'circle'"
        [style.width]="width"
        [style.height]="variant === 'circle' ? width : height"
      ></span>
    }
  `,
  host: { 'aria-hidden': 'true' },
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .skeleton {
      flex-shrink: 0;
    }

    .text {
      min-height: 0.875rem;
      border-radius: var(--radius-sm);
    }

    .text:last-child:not(:first-child) {
      max-width: 60%;
    }

    .circle {
      border-radius: 50%;
    }
  `]
})
export class SkeletonComponent {
  @Input() variant: 'block' | 'text' | 'circle' = 'block';
  @Input() width = '100%';
  @Input() height?: string;
  @Input() count = 1;

  get items(): unknown[] {
    return Array.from({ length: this.count });
  }
}
