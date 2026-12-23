import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CartItem } from '../../../core/models/cart.model';
import { ImageUrlPipe } from '../../../shared/pipes/image-url.pipe';

/** Savatdagi bitta mahsulot qatori (faqat ko'rinish, mantiq cart-view'da). */
@Component({
  selector: 'app-cart-item',
  standalone: true,
  imports: [CommonModule, RouterModule, ImageUrlPipe],
  template: `
    <div class="thumb">
      <img
        *ngIf="item.product?.image && !imageFailed; else fallback"
        [src]="item.product?.image | imageUrl"
        alt=""
        width="72"
        height="72"
        loading="lazy"
        decoding="async"
        (error)="imageFailed = true"
      />
      <ng-template #fallback>
        <span class="thumb-letter" aria-hidden="true">{{ name.charAt(0).toUpperCase() }}</span>
      </ng-template>
    </div>

    <div class="body">
      <div class="top">
        <a class="name" [routerLink]="['/products', item.productId]">{{ name }}</a>
        <button
          type="button"
          class="remove"
          [disabled]="removing"
          [attr.aria-label]="name + ': savatdan o\\'chirish'"
          (click)="remove.emit()"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
          </svg>
        </button>
      </div>

      <div class="bottom">
        <div class="stepper" role="group" [attr.aria-label]="name + ': miqdor'">
          <button
            type="button"
            [disabled]="item.quantity <= 1 || updating"
            aria-label="Kamaytirish"
            (click)="quantityChange.emit(item.quantity - 1)"
          >−</button>
          <output aria-live="polite">{{ item.quantity }}</output>
          <button
            type="button"
            [disabled]="updating || maxReached"
            aria-label="Ko'paytirish"
            (click)="quantityChange.emit(item.quantity + 1)"
          >+</button>
        </div>

        <div class="price" *ngIf="price !== null; else unknownPrice">
          <strong>{{ price * item.quantity | number:'1.0-0' }} so'm</strong>
          <small *ngIf="item.quantity > 1">{{ price | number:'1.0-0' }} so'm / dona</small>
        </div>
        <ng-template #unknownPrice><div class="price"><small>Narx yuklanmadi</small></div></ng-template>
      </div>

      <p class="stock" *ngIf="showStock" [class.exceeded]="exceeded">
        {{ exceeded ? 'Omborda faqat ' + stock + ' dona bor. Miqdorni kamaytiring.' : 'Omborda ' + stock + ' dona qoldi' }}
      </p>
    </div>
  `,
  styleUrl: './cart-item.component.css'
})
export class CartItemComponent {
  @Input({ required: true }) item!: CartItem;
  @Input() stock: number | null = null;
  @Input() maxReached = false;
  @Input() exceeded = false;
  @Input() updating = false;
  @Input() removing = false;
  @Output() quantityChange = new EventEmitter<number>();
  @Output() remove = new EventEmitter<void>();

  imageFailed = false;

  get name(): string {
    return this.item.product?.name || `Mahsulot #${this.item.productId}`;
  }

  get price(): number | null {
    return this.item.product?.price ?? this.item.unitPrice ?? null;
  }

  /** Qoldiq faqat xaridorga kerak bo'lganda ko'rsatiladi: oz qolganda yoki limitga yetganda. */
  get showStock(): boolean {
    return this.stock !== null && (this.stock <= 5 || this.maxReached || this.exceeded);
  }
}
