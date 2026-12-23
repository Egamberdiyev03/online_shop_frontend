import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Product } from '../../../core/models/product.model';
import { ImageUrlPipe } from '../../../shared/pipes/image-url.pipe';

/** Mahsulot kartasi: faqat ko'rinish. Savat va admin amallari ota-komponentda bajariladi. */
@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [DecimalPipe, RouterLink, ImageUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
          <span class="pcard-letter" aria-hidden="true">{{ product().name.charAt(0).toUpperCase() }}</span>
        }

        @if (soldOut()) {
          <span class="pcard-flag">Tugagan</span>
        } @else if (lowStock()) {
          <span class="pcard-flag low">Oxirgi {{ product().quantity }} dona</span>
        }
      </div>

      <div class="pcard-body">
        <div class="pcard-price">{{ product().price | number:'1.0-0' }} <span>so'm</span></div>

        <h3 class="pcard-name">
          <a class="pcard-link" [routerLink]="['/products', product().id]" (click)="opened.emit()">{{ product().name }}</a>
        </h3>

        <div class="pcard-meta">
          @if (product().commentsCount) {
            <span class="pcard-rating" [attr.aria-label]="'Baho ' + (product().averageRating || 0).toFixed(1) + ', ' + product().commentsCount + ' ta sharh'">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
              {{ (product().averageRating || 0).toFixed(1) }}
              <span class="pcard-count">({{ product().commentsCount }})</span>
            </span>
          }
          <span class="pcard-branch">{{ branchName() }}</span>
        </div>

        @if (canBuy() || canManage()) {
          <div class="pcard-actions">
            @if (canBuy()) {
              <button
                type="button"
                class="btn pcard-btn"
                [class.btn-primary]="!soldOut()"
                [class.btn-secondary]="soldOut()"
                [disabled]="soldOut() || adding()"
                [attr.aria-label]="product().name + (soldOut() ? ': mavjud emas' : ': savatga qo\\'shish')"
                (click)="add.emit()"
              >
                {{ soldOut() ? 'Mavjud emas' : adding() ? "Qo'shilmoqda..." : 'Savatga' }}
              </button>
            }
            @if (canManage()) {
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
            }
          </div>
        }
      </div>
    </article>
  `,
  styleUrl: './product-card.component.css'
})
export class ProductCardComponent {
  product = input.required<Product>();
  branchName = input('');
  /** Birinchi ekrandagi rasmlar darhol, qolganlari ko'ringanda yuklanadi */
  priority = input(false);
  adding = input(false);
  canBuy = input(false);
  canManage = input(false);
  lowStockThreshold = input(5);

  add = output<void>();
  edit = output<void>();
  remove = output<void>();
  opened = output<void>();

  soldOut = computed(() => this.product().quantity <= 0);
  lowStock = computed(() => this.product().quantity <= this.lowStockThreshold());
  /** Rasm manzili o'zgarsa, xato holati qayta boshlanadi */
  imageFailed = linkedSignal({ source: () => this.product().image, computation: () => false });
}
