import { Injectable, computed, inject, signal } from '@angular/core';
import { Product } from '../../core/models/product.model';
import { AuthStateService } from '../../core/services/auth-state.service';
import { CartService } from '../../core/services/cart.service';

/**
 * Ro'yxatdagi "+ / −" tugmalari. Son ekranda darhol o'zgaradi, ketma-ket bosishlar esa
 * bitta so'rovga yig'iladi. So'rovlarni CartService yuboradi, xato bo'lsa savatdagi asl son qaytadi.
 */
@Injectable({ providedIn: 'root' })
export class QuickCartService {
  private static readonly DELAY_MS = 350;

  private cart = inject(CartService);
  private authState = inject(AuthStateService);

  /** Foydalanuvchi tanlagan, lekin hali savatga yozilmagan sonlar */
  private wanted = signal<ReadonlyMap<number, number>>(new Map());
  private timers = new Map<number, ReturnType<typeof setTimeout>>();
  private busy = new Set<number>();

  /** Mahsulot id -> savatdagi soni */
  quantities = computed<ReadonlyMap<number, number>>(() => {
    const result = new Map(this.cart.cartItems().map(item => [item.productId, item.quantity]));
    this.wanted().forEach((quantity, id) => result.set(id, quantity));
    return result;
  });

  /** Sonni bittaga o'zgartiradi: 0 dan kam ham, ombordagi qoldiqdan ko'p ham bo'lmaydi */
  change(product: Product, step: number): void {
    const current = this.quantities().get(product.id) ?? 0;
    const next = step > 0 ? Math.max(current, Math.min(current + step, product.quantity)) : Math.max(0, current + step);
    if (next === current) return;

    this.setWanted(product.id, next);
    clearTimeout(this.timers.get(product.id));
    this.timers.set(product.id, setTimeout(() => this.sync(product.id), QuickCartService.DELAY_MS));
  }

  /** Sahifadan chiqishda kutib turgan o'zgarishlar darhol yuboriladi */
  flush(): void {
    [...this.timers.keys()].forEach(id => this.sync(id));
  }

  private sync(productId: number): void {
    clearTimeout(this.timers.get(productId));
    this.timers.delete(productId);
    if (this.busy.has(productId)) return;

    const target = this.wanted().get(productId);
    if (target === undefined) return;

    const current = this.cart.cartItems().find(item => item.productId === productId)?.quantity ?? 0;
    if (target === current) {
      this.setWanted(productId, null);
      return;
    }

    const customerId = this.authState.currentCustomerId();
    const request = current === 0
      ? this.cart.addItem(customerId, productId, target)
      : target === 0
        ? this.cart.removeItem(customerId, productId)
        : this.cart.updateQuantity(customerId, productId, target);

    this.busy.add(productId);
    request.subscribe({
      next: () => {
        this.busy.delete(productId);
        if (this.wanted().get(productId) === target) {
          this.setWanted(productId, null);
        } else if (!this.timers.has(productId)) {
          this.sync(productId);
        }
      },
      error: () => {
        this.busy.delete(productId);
        clearTimeout(this.timers.get(productId));
        this.timers.delete(productId);
        this.setWanted(productId, null);
      }
    });
  }

  private setWanted(productId: number, quantity: number | null): void {
    this.wanted.update(map => {
      const next = new Map(map);
      if (quantity === null) next.delete(productId);
      else next.set(productId, quantity);
      return next;
    });
  }
}
