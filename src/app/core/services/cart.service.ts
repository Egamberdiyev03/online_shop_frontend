import { Injectable, inject, signal, effect, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap, of, forkJoin, catchError, throwError, switchMap, finalize, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cart, CartItem, CreateCartDto } from '../models/cart.model';
import { ResponseModel, unwrapResult, isErrorResponse } from '../models/response.model';
import { NotificationService } from './notification.service';
import { AuthStateService } from './auth-state.service';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private http = inject(HttpClient);
  private notification = inject(NotificationService);
  private authState = inject(AuthStateService);
  private apiUrl = `${environment.apiUrl}/Cart`;
  private readonly GUEST_CART_KEY = 'online_shop_guest_cart';

  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private lastLoadedCartKey: string | null = null;
  private syncingGuestCart = false;
  private inFlightCart$: Observable<Cart> | null = null;
  private inFlightCustomerId: number | null = null;

  // Signals-based cart state for instant reactive UI across header, cart page, and buttons
  currentCart = signal<Cart | null>(null);
  cartItems = signal<CartItem[]>([]);
  cartItemsCount = signal<number>(0);
  cartCount = this.cartItemsCount;
  isLoading = signal<boolean>(false);

  constructor() {
    if (!this.isBrowser) return;

    if (!this.authState.isAuthenticated() && this.authState.canUseCart()) {
      const guestItems = this.getGuestCart();
      this.cartItems.set(guestItems);
      this.cartItemsCount.set(this.calculateCount(guestItems));
      this.lastLoadedCartKey = 'guest';
    }

    effect(() => {
      const isAuth = this.authState.isAuthenticated();
      const canUse = this.authState.canUseCart();
      const customerId = this.authState.currentCustomerId();

      if (!canUse) {
        this.lastLoadedCartKey = null;
        this.currentCart.set(null);
        this.cartItems.set([]);
        this.cartItemsCount.set(0);
        return;
      }

      if (!isAuth || !customerId || customerId <= 0) {
        this.lastLoadedCartKey = 'guest';
        const guestItems = this.getGuestCart();
        this.currentCart.set(null);
        this.cartItems.set(guestItems);
        this.cartItemsCount.set(this.calculateCount(guestItems));
        return;
      }

      if (this.syncingGuestCart) {
        return;
      }

      const key = `user:${customerId}`;
      if (this.lastLoadedCartKey !== key) {
        this.lastLoadedCartKey = key;
        this.getByCustomerId(customerId).subscribe({ error: () => {} });
      }
    });
  }

  private getGuestCart(): CartItem[] {
    if (!this.isBrowser) return [];
    const raw = localStorage.getItem(this.GUEST_CART_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveGuestCart(items: CartItem[]): void {
    if (this.isBrowser) {
      localStorage.setItem(this.GUEST_CART_KEY, JSON.stringify(items));
    }
    this.cartItems.set(items);
    this.cartItemsCount.set(this.calculateCount(items));
  }

  private calculateCount(items: CartItem[]): number {
    return items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  }

  private setCartItemsState(items: CartItem[], cart?: Cart | null): void {
    this.cartItems.set(items);
    this.cartItemsCount.set(this.calculateCount(items));
    if (cart !== undefined) {
      this.currentCart.set(cart);
      return;
    }
    const existingCart = this.currentCart();
    if (existingCart) {
      this.currentCart.set({
        ...existingCart,
        items,
        cartItems: items
      });
    }
  }

  private applyLocalAddFallback(customerId: number, productId: number, quantity: number): void {
    const current = this.cartItems().map(item => ({ ...item }));
    const existing = current.find(i => i.productId === productId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      current.push({
        id: 0,
        cartId: this.currentCart()?.id || 0,
        productId,
        quantity
      });
    }
    this.setCartItemsState(current);
    if (customerId > 0) {
      this.lastLoadedCartKey = `user:${customerId}`;
    }
  }

  getByCustomerId(customerId?: number, forceRefresh = false): Observable<Cart> {
    const id = (customerId !== undefined && customerId !== null) ? customerId : this.authState.currentCustomerId();
    // Agar mijoz tizimga kirmagan bo'lsa (mehmon bo'lsa)
    if (!id || id <= 0) {
      const guestItems = this.getGuestCart();
      const mockCart: Cart = {
        id: 0,
        customerId: 0,
        createdAt: new Date().toISOString(),
        items: guestItems,
        cartItems: guestItems
      };
      this.currentCart.set(mockCart);
      this.cartItems.set(guestItems);
      this.cartItemsCount.set(this.calculateCount(guestItems));
      return of(mockCart);
    }

    if (!forceRefresh && this.inFlightCart$ && this.inFlightCustomerId === id) {
      return this.inFlightCart$;
    }

    this.lastLoadedCartKey = `user:${id}`;
    this.isLoading.set(true);

    const request$ = this.http.get<ResponseModel<Cart> | Cart>(`${this.apiUrl}/GetByUserIdCart`).pipe(
      map(res => unwrapResult(res)),
      tap(cart => {
        const items = cart?.cartItems || cart?.items || [];
        this.setCartItemsState(items, cart);
      }),
      catchError(err => {
        if (err?.status === 404) {
          const emptyCart: Cart = {
            id: 0,
            customerId: id,
            createdAt: new Date().toISOString(),
            items: [],
            cartItems: []
          };
          this.setCartItemsState([], null);
          return of(emptyCart);
        }
        return throwError(() => err);
      }),
      finalize(() => {
        this.isLoading.set(false);
        this.inFlightCart$ = null;
        this.inFlightCustomerId = null;
      }),
      shareReplay(1)
    );

    this.inFlightCustomerId = id;
    this.inFlightCart$ = request$;
    return request$;
  }

  addItem(customerId?: number, productId: number = 0, quantity: number = 1): Observable<boolean> {
    const id = (customerId !== undefined && customerId !== null) ? customerId : this.authState.currentCustomerId();
    // Agar mijoz tizimga kirmagan bo'lsa (mehmon), savatni localStorage'da saqlaymiz
    if (!id || id <= 0) {
      const items = this.getGuestCart();
      const existing = items.find(i => i.productId === productId);
      if (existing) {
        existing.quantity += quantity;
      } else {
        items.push({
          id: Date.now(),
          cartId: 0,
          productId: productId,
          quantity: quantity
        });
      }
      this.saveGuestCart(items);
      return of(true);
    }

    // Tizimga kirgan mijoz uchun backend API (userId tokendan olinadi)
    return this.http.post<ResponseModel<boolean> | boolean>(
      `${this.apiUrl}/AddItemtoCart?productId=${productId}&quantity=${quantity}`,
      null
    ).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (isErrorResponse(resp)) {
            const msg = resp.message || "Mahsulotni savatga qo'shishda xatolik yuz berdi.";
            this.notification.error(msg);
            throw new Error(msg);
          }
        }
        const unwrapped = unwrapResult(res);
        if (unwrapped === false) {
          const msg = (res as any)?.message || "Mahsulotni savatga qo'shib bo'lmadi.";
          this.notification.error(msg);
          throw new Error(msg);
        }
        return true;
      }),
      switchMap(() =>
        this.getByCustomerId(id, true).pipe(
          map(() => true),
          catchError(() => {
            this.applyLocalAddFallback(id, productId, quantity);
            return of(true);
          })
        )
      )
    );
  }

  // addToCart alias
  addToCart(customerId?: number, productId: number = 0, quantity: number = 1): Observable<boolean> {
    return this.addItem(customerId, productId, quantity);
  }

  updateQuantity(customerId?: number, productId: number = 0, quantity: number = 1): Observable<boolean> {
    const id = (customerId !== undefined && customerId !== null) ? customerId : this.authState.currentCustomerId();
    if (!id || id <= 0) {
      const items = this.getGuestCart().map(item =>
        item.productId === productId ? { ...item, quantity } : item
      );
      this.saveGuestCart(items);
      return of(true);
    }

    // Optimistic local update
    const previousCart = this.currentCart();
    const previousItems = this.cartItems().map(item => ({ ...item }));
    const nextItems = previousItems.map(item =>
      item.productId === productId ? { ...item, quantity } : item
    );
    this.setCartItemsState(nextItems);

    return this.http.put<ResponseModel<boolean> | boolean>(
      `${this.apiUrl}/Update?productId=${productId}&quantity=${quantity}`,
      null
    ).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (isErrorResponse(resp)) {
            const msg = resp.message || "Savatni yangilashda xatolik yuz berdi.";
            this.notification.error(msg);
            throw new Error(msg);
          }
        }
        return unwrapResult(res) === true;
      }),
      catchError(err => {
        this.setCartItemsState(previousItems, previousCart);
        return throwError(() => err);
      })
    );
  }

  removeItem(customerId?: number, productId: number = 0): Observable<boolean> {
    const id = (customerId !== undefined && customerId !== null) ? customerId : this.authState.currentCustomerId();
    if (!id || id <= 0) {
      const items = this.getGuestCart().filter(item => item.productId !== productId);
      this.saveGuestCart(items);
      return of(true);
    }

    // Optimistic local update
    const previousCart = this.currentCart();
    const previousItems = this.cartItems().map(item => ({ ...item }));
    const nextItems = previousItems.filter(item => item.productId !== productId);
    this.setCartItemsState(nextItems);

    return this.http.delete<ResponseModel<boolean> | boolean>(
      `${this.apiUrl}/RemoveItemfromCart?productId=${productId}`
    ).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (isErrorResponse(resp)) {
            const msg = resp.message || "Mahsulotni savatdan o'chirishda xatolik yuz berdi.";
            this.notification.error(msg);
            throw new Error(msg);
          }
        }
        return unwrapResult(res) === true;
      }),
      catchError(err => {
        this.setCartItemsState(previousItems, previousCart);
        return throwError(() => err);
      })
    );
  }

  createCart(dto: CreateCartDto): Observable<Cart> {
    return this.http.post<ResponseModel<Cart> | Cart>(`${this.apiUrl}/Create`, dto).pipe(
      map(res => unwrapResult(res))
    );
  }

  clearLocalCart(): void {
    if (this.isBrowser) {
      localStorage.removeItem(this.GUEST_CART_KEY);
    }
    this.currentCart.set(null);
    this.cartItems.set([]);
    this.cartItemsCount.set(0);
  }

  // Tizimga kirganda mehmondagi savatni foydalanuvchiga ko'chirish
  syncGuestCartToUser(userId?: number): Observable<boolean> {
    const guestItems = this.getGuestCart();
    const id = (userId !== undefined && userId !== null && userId > 0)
      ? userId
      : this.authState.currentCustomerId();

    const refreshUserCart = (): Observable<boolean> => {
      if (id > 0 && this.authState.canUseCart()) {
        this.lastLoadedCartKey = `user:${id}`;
        return this.getByCustomerId(id, true).pipe(
          map(() => true),
          catchError(() => of(true))
        );
      }
      return of(true);
    };

    if (!guestItems || guestItems.length === 0) {
      return refreshUserCart();
    }

    this.syncingGuestCart = true;
    const requests = guestItems.map(item =>
      this.http.post<any>(
        `${this.apiUrl}/AddItemtoCart?productId=${item.productId}&quantity=${item.quantity}`,
        null
      )
    );

    return forkJoin(requests).pipe(
      switchMap(() => {
        if (this.isBrowser) {
          localStorage.removeItem(this.GUEST_CART_KEY);
        }
        this.syncingGuestCart = false;
        return refreshUserCart();
      }),
      catchError(() => {
        if (this.isBrowser) {
          localStorage.removeItem(this.GUEST_CART_KEY);
        }
        this.syncingGuestCart = false;
        return refreshUserCart();
      })
    );
  }
}
