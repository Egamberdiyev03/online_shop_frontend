import { Component, Input, computed, inject } from '@angular/core';
import { CartService } from '../../../core/services/cart.service';
import { LineIconComponent } from '../../../shared/icons/line-icon.component';

/** Foydalanuvchi himoyalangan sahifadan kirishga yo'naltirilganda sababini tushuntiradi */
@Component({
  selector: 'app-login-reason',
  standalone: true,
  imports: [LineIconComponent],
  template: `
    <div class="reason" role="status">
      <app-line-icon [name]="fromCart ? 'cart' : 'user'" [size]="22" />
      <p>
        @if (fromCart && itemsCount() > 0) {
          <strong>Savatingiz saqlangan</strong>
          <span>{{ itemsCount() }} ta mahsulot sizni kutyapti. Davom etish uchun kiring.</span>
        } @else if (fromCart) {
          <strong>Savatni ochish uchun kiring</strong>
          <span>Buyurtma berish uchun hisobingiz kerak bo'ladi.</span>
        } @else {
          <strong>Davom etish uchun kiring</strong>
          <span>Bu sahifa faqat hisobingizga kirganingizda ochiladi.</span>
        }
      </p>
    </div>
  `,
  styles: [`
    .reason {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-5);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      background: var(--primary-light);
      color: var(--primary-text);
    }
    p { display: flex; flex-direction: column; font-size: var(--text-sm); line-height: 1.4; }
    strong { color: var(--text-main); }
    span { color: var(--text-muted); }
  `]
})
export class LoginReasonComponent {
  @Input({ required: true }) returnUrl!: string;

  private cart = inject(CartService);
  itemsCount = computed(() => this.cart.cartItemsCount());

  get fromCart(): boolean {
    return this.returnUrl.split(/[?#]/)[0] === '/cart';
  }
}
