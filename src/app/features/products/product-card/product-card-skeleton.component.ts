import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Karta bilan bir xil o'lchamda, yuklangandan keyin sahifa sakramaydi. */
@Component({
  selector: 'app-product-card-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pcard" aria-hidden="true">
      <div class="pcard-media skeleton"></div>
      <div class="pcard-body">
        <div class="pcard-price"><span class="skeleton bar" style="width: 60%"></span></div>
        <div class="pcard-name">
          <span class="skeleton bar" style="width: 95%"></span>
          <span class="skeleton bar" style="width: 65%"></span>
        </div>
        <div class="pcard-shop"><span class="skeleton pcard-shop-mark"></span><span class="skeleton bar" style="width: 50%"></span></div>
        @if (withAction()) {
          <div class="pcard-actions"><span class="skeleton pcard-btn"></span></div>
        }
      </div>
    </div>
  `,
  styleUrl: './product-card.component.css',
  styles: [`
    .pcard-media, .pcard-btn { border-radius: 0; }
    .pcard-btn { border-radius: var(--radius-md); }
    .pcard-price { min-height: 1.3em; display: flex; align-items: center; }
    .bar { display: block; height: 0.75em; margin: 0.25em 0; border-radius: var(--radius-sm); }
  `]
})
export class ProductCardSkeletonComponent {
  withAction = input(false);
}
