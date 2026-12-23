import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../../../core/models/product.model';
import { ImageUrlPipe } from '../../../shared/pipes/image-url.pipe';

/** Mahsulot kartasi: faqat ko'rinish. Savat va admin amallari ota-komponentda bajariladi. */
@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [DecimalPipe, NgTemplateOutlet, RouterLink, ImageUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.wide]': 'wide()', '[attr.data-look]': 'look()' },
  template: `
    <article class="pcard" [class.sold-out]="soldOut()">
      <div class="pcard-media">
        @if (product().image && !imageFailed()) {
          <img
            class="pcard-img"
            [src]="product().image | imageUrl"
            alt=""
            width="400"
            height="400"
            decoding="async"
            [attr.loading]="priority() ? 'eager' : 'lazy'"
            [attr.fetchpriority]="priority() ? 'high' : 'auto'"
            (error)="imageFailed.set(true)"
          />
        } @else {
          <span class="pcard-letter" [attr.data-tone]="product().categoryId % 6" aria-hidden="true">{{ product().name.charAt(0).toUpperCase() }}</span>
        }

        <div class="pcard-top">
          @if (soldOut()) {
            <span class="pcard-flag">Tugagan</span>
          } @else if (lowStock()) {
            <span class="pcard-flag" [class.low]="product().quantity > 2" [class.last]="product().quantity <= 2">{{ product().quantity }} ta qoldi</span>
          }
          @if (product().commentsCount) {
            <span class="pcard-rating" role="img" [attr.aria-label]="'Baho ' + (product().averageRating || 0).toFixed(1) + ', ' + product().commentsCount + ' ta sharh'">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
              {{ (product().averageRating || 0).toFixed(1) }}
              <span class="pcard-count">({{ product().commentsCount }})</span>
            </span>
          }
        </div>

        @if (look() === 'photo') { <ng-container [ngTemplateOutlet]="buy"></ng-container> }
      </div>

      <div class="pcard-body">
        <div class="pcard-price">{{ product().price | number:'1.0-0' }} <span>so'm</span></div>

        <h3 class="pcard-name">
          <a class="pcard-link" [routerLink]="['/products', product().id]" (click)="opened.emit()">{{ product().name }}</a>
        </h3>

        @if (branchName()) {
          <div class="pcard-shop">
            <span class="pcard-shop-mark" [attr.data-tone]="(product().companyBranchId ?? 0) % 6" aria-hidden="true">{{ branchName().charAt(0).toUpperCase() }}</span>
            <span class="pcard-shop-name">{{ branchName() }}</span>
            @if (look() === 'icon') { <ng-container [ngTemplateOutlet]="buy"></ng-container> }
          </div>
        }

        @if (look() === 'below') { <ng-container [ngTemplateOutlet]="buy"></ng-container> }

        @if (canManage()) {
          <div class="pcard-actions">
            <button type="button" class="btn btn-secondary pcard-btn" [attr.aria-label]="product().name + ': tahrirlash'" title="Tahrirlash" (click)="edit.emit()">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button type="button" class="btn btn-danger pcard-btn" [attr.aria-label]="product().name + ': o\\'chirish'" title="O'chirish" (click)="remove.emit()">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14"/>
              </svg>
            </button>
          </div>
        }
      </div>
    </article>

    <ng-template #buy>
      @if (canBuy() && inCart() > 0) {
        <div class="pcard-buy open">
          <button type="button" class="pcard-step stepper-btn" [attr.aria-label]="product().name + (inCart() === 1 ? ': savatdan olib tashlash' : ': bitta kamaytirish')" (click)="quantityChange.emit(inCart() - 1)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>
          </button>
          <span class="pcard-qty">{{ inCart() }}</span>
          <button type="button" class="pcard-step stepper-btn" [disabled]="inCart() >= product().quantity" [attr.aria-label]="product().name + ': yana bitta qo\\'shish'" (click)="quantityChange.emit(inCart() + 1)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          </button>
        </div>
      } @else if (canBuy() && !soldOut()) {
        <button type="button" class="pcard-buy pcard-add stepper-btn" [attr.aria-label]="product().name + ': savatga qo\\'shish'" (click)="quantityChange.emit(1)">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20.5" r="1.3"/><circle cx="18" cy="20.5" r="1.3"/><path d="M2 3h2.6l2.3 11.2a1.6 1.6 0 001.6 1.3h8.7a1.6 1.6 0 001.6-1.25L20.5 7H5.5"/></svg>
          <span class="pcard-add-text">Savatga</span>
        </button>
      }
    </ng-template>
  `,
  styleUrl: './product-card.component.css'
})
export class ProductCardComponent {
  product = input.required<Product>();
  branchName = input('');
  /** Birinchi ekrandagi rasmlar darhol, qolganlari ko'ringanda yuklanadi */
  priority = input(false);
  /** Telefonda butun qatorni egallaydigan yotiq karta, bir xil qatorlarni bo'lib turadi */
  wide = input(false);
  /** Savatdagi soni */
  inCart = input(0);
  look = input(localStorage.getItem('look') || 'photo');
  canBuy = input(false);
  canManage = input(false);
  lowStockThreshold = input(5);

  quantityChange = output<number>();
  edit = output<void>();
  remove = output<void>();
  opened = output<void>();

  soldOut = computed(() => this.product().quantity <= 0);
  lowStock = computed(() => this.product().quantity <= this.lowStockThreshold());
  /** Rasm manzili o'zgarsa, xato holati qayta boshlanadi */
  imageFailed = linkedSignal({ source: () => this.product().image, computation: () => false });
}
