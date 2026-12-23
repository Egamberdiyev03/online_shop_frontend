import { Component, ElementRef, inject, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { switchMap, of, forkJoin, catchError, Subject, Subscription, debounceTime } from 'rxjs';
import { Cart, CartItem } from '../../../core/models/cart.model';
import { Product } from '../../../core/models/product.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { CreateOrderDto } from '../../../core/models/order.model';
import { CartService } from '../../../core/services/cart.service';
import { ProductService } from '../../../core/services/product.service';
import { OrderService, DeliveryFeeResult } from '../../../core/services/order.service';
import { PaymentService } from '../../../core/services/payment.service';
import { CompanyService } from '../../../core/services/company.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TelegramService } from '../../../core/services/telegram.service';
import { MapService } from '../../../core/services/map.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LocationPickerComponent, SelectedLocation } from '../../../shared/components/location-picker/location-picker.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { CardPaymentComponent } from '../components/card-payment.component';
import { CartItemComponent } from '../components/cart-item.component';
import { CartSkeletonComponent } from '../components/cart-skeleton.component';
import { CheckoutMode } from '../components/checkout-mode';
import { ChoiceTile, ChoiceTilesComponent } from '../components/choice-tiles.component';
import { OrderBarComponent } from '../components/order-bar.component';
import { OrderSuccessComponent } from '../components/order-success.component';
import { PickupBranchesComponent } from '../components/pickup-branches.component';
import { PICKUP_LABEL } from '../../../core/utils/pickup.utils';
import * as L from 'leaflet';

interface EnrichedCartItem extends CartItem {
  product?: Product;
}

const ICONS = {
  truck: 'M2 6h12v10H2zM14 9h4l4 4v3h-8M8.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19.5 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  cash: 'M2 6h20v12H2zM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM5.5 9.5v5M18.5 9.5v5',
  card: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM2 10h20M6 15h4'
};

@Component({
  selector: 'app-cart-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    EmptyStateComponent,
    ErrorStateComponent,
    LocationPickerComponent,
    CardPaymentComponent,
    CartItemComponent,
    CartSkeletonComponent,
    ChoiceTilesComponent,
    OrderBarComponent,
    OrderSuccessComponent,
    PickupBranchesComponent
  ],
  templateUrl: './cart-view.component.html',
  styleUrl: './cart-view.component.css'
})
export class CartViewComponent implements OnInit, OnDestroy {
  private cartService = inject(CartService);
  private productService = inject(ProductService);
  private orderService = inject(OrderService);
  private paymentService = inject(PaymentService);
  private companyService = inject(CompanyService);
  public authState = inject(AuthStateService);
  private notification = inject(NotificationService);
  private tg = inject(TelegramService);
  private router = inject(Router);
  private mapService = inject(MapService);

  rawCart: Cart | null = null;
  enrichedItems: EnrichedCartItem[] = [];

  isLoading = true;
  loadFailed = false;
  updatingProductId: number | null = null;
  removingProductId: number | null = null;
  isPlacingOrder = false;
  showSuccessModal = false;

  // Checkout to'lov va qabul qilish usuli
  private _checkoutMode: CheckoutMode = 'cash_delivery';

  get checkoutMode(): CheckoutMode {
    return this._checkoutMode;
  }

  set checkoutMode(value: CheckoutMode) {
    const prevMode = this._checkoutMode;
    this._checkoutMode = value;
    // Yetkazish narxi to'lov usuliga bog'liq emas: faqat yetkazish/olib ketish almashganda yangilanadi
    if ((prevMode === 'pickup') !== (value === 'pickup')) {
      this.clearDeliveryFeeState();
      this.triggerDeliveryFeeCalculation();
    }
  }
  createdCheckoutMode: CheckoutMode = 'cash_delivery';
  selectedReceiptFile: File | null = null;
  selectedReceiptPreview: string | null = null;
  paymentNote = '';

  // Filial ma'lumotlari
  cartBranches: CompanyBranch[] = [];
  showBranchDetails = false;

  // Location picker state
  showLocationPicker = false;
  deliveryLocation: SelectedLocation | null = null;

  // Delivery fee calculation state
  deliveryFeeResult: DeliveryFeeResult | null = null;
  isCalculatingDelivery = false;
  deliveryFeeError: string | null = null;
  private deliveryFeeRequest?: Subscription;
  private calculateDeliveryFee$ = new Subject<{ lat: number; lon: number }>();

  // Branch map modal state
  showBranchMapModal = false;
  viewingBranch: CompanyBranch | null = null;
  branchMapId = 'branch-map-' + Math.random().toString(36).substring(2, 9);
  private branchMap?: L.Map;

  ngOnInit(): void {
    this.loadCart();
    this.setupDeliveryFeeCalculation();
  }

  private setupDeliveryFeeCalculation(): void {
    this.calculateDeliveryFee$.pipe(
      debounceTime(300)
    ).subscribe(({ lat, lon }) => {
      this.fetchDeliveryFee(lat, lon);
    });
  }

  private fetchDeliveryFee(lat: number, lon: number): void {
    this.isCalculatingDelivery = true;
    this.deliveryFeeError = null;

    this.deliveryFeeRequest?.unsubscribe();
    this.deliveryFeeRequest = this.orderService.getDeliveryFee(lat, lon).subscribe({
      next: (result) => {
        this.isCalculatingDelivery = false;
        this.deliveryFeeResult = result;
        if (!result.isAvailable) {
          this.deliveryFeeError = result.error || 'Ushbu manzilga yetkazib berish mavjud emas';
        }
      },
      error: (err) => {
        this.isCalculatingDelivery = false;
        this.deliveryFeeError = err?.message || 'Yetkazish haqini hisoblashda xatolik';
        this.deliveryFeeResult = null;
      }
    });
  }

  triggerDeliveryFeeCalculation(): void {
    if (this.isDelivery && this.deliveryLocation && this.enrichedItems.length > 0) {
      // Eski summa yangi javobgacha ko'rinib turmasligi uchun
      this.clearDeliveryFeeState();
      this.isCalculatingDelivery = true;
      this.calculateDeliveryFee$.next({
        lat: this.deliveryLocation.latitude,
        lon: this.deliveryLocation.longitude
      });
    }
  }

  private clearDeliveryFeeState(): void {
    this.deliveryFeeRequest?.unsubscribe();
    this.deliveryFeeResult = null;
    this.deliveryFeeError = null;
    this.isCalculatingDelivery = false;
  }

  ngOnDestroy(): void {
    if (this.branchMap) {
      this.branchMap.remove();
      this.branchMap = undefined;
    }
    this.deliveryFeeRequest?.unsubscribe();
    this.calculateDeliveryFee$.complete();
  }

  loadCart(): void {
    if (!this.authState.canUseCart()) {
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    this.loadFailed = false;
    const customerId = this.authState.currentCustomerId();

    this.cartService.getByCustomerId(customerId).subscribe({
      next: (cart) => {
        this.rawCart = cart;
        const items = cart?.cartItems || cart?.items || [];
        this.resolveProductDetails(items);
      },
      error: () => {
        this.isLoading = false;
        this.loadFailed = true;
      }
    });
  }

  private normalizeCartItem(raw: CartItem): CartItem {
    const anyItem = raw as any;
    const rawName = raw.productName ?? anyItem.ProductName;
    const productName = typeof rawName === 'string' ? rawName.trim() : rawName;
    const productImage = raw.productImage ?? anyItem.ProductImage;
    const companyBranchId = raw.companyBranchId ?? anyItem.CompanyBranchId;
    const unitPrice = raw.unitPrice ?? anyItem.UnitPrice;
    const availableQuantity = raw.availableQuantity ?? anyItem.AvailableQuantity;

    return {
      ...raw,
      productName: productName || undefined,
      productImage,
      companyBranchId,
      unitPrice,
      availableQuantity: typeof availableQuantity === 'number' ? availableQuantity : undefined
    };
  }

  private resolveProductDetails(items: CartItem[]): void {
    const normalizedItems = items.map(item => this.normalizeCartItem(item));

    if (normalizedItems.length === 0) {
      this.enrichedItems = [];
      this.isLoading = false;
      return;
    }

    const hasCompleteCartMetadata = (item: CartItem): boolean =>
      Boolean(item.productName) && item.availableQuantity != null;

    const toProductFromCartItem = (item: CartItem): Product | undefined => {
      if (!item.productName && item.unitPrice == null && item.availableQuantity == null) {
        return undefined;
      }
      return {
        id: item.productId,
        name: item.productName || `Mahsulot #${item.productId}`,
        description: '',
        price: item.unitPrice ?? 0,
        categoryId: 0,
        createdAt: '',
        image: item.productImage || '',
        companyBranchId: item.companyBranchId || 0,
        quantity: item.availableQuantity ?? 0
      };
    };

    const missingProductIds = Array.from(
      new Set(
        normalizedItems
          .filter(item => !hasCompleteCartMetadata(item))
          .map(item => item.productId)
      )
    );

    // Backend GetByUserIdCart ProductName va AvailableQuantity qaytarsa — qo'shimcha Product API chaqirilmaydi
    if (missingProductIds.length === 0) {
      this.enrichedItems = normalizedItems.map(item => ({
        ...item,
        product: toProductFromCartItem(item)
      }));
      this.isLoading = false;
      this.loadBranchInfo();
      return;
    }

    // Fallback: nomi yoki ombor qoldig'i yetishmagan itemlar uchun GetAll o'rniga faqat kerakli ID lar bo'yicha GetById
    forkJoin(
      missingProductIds.map(id => this.productService.getById(id).pipe(catchError(() => of(null))))
    ).subscribe({
      next: (fetchedProducts) => {
        const productMap = new Map<number, Product>();
        fetchedProducts.forEach(p => {
          if (p) productMap.set(p.id, p);
        });
        this.enrichedItems = normalizedItems.map(item => {
          const fetched = productMap.get(item.productId);
          if (fetched) {
            return {
              ...item,
              productName: fetched.name || item.productName,
              productImage: fetched.image || item.productImage,
              companyBranchId: fetched.companyBranchId || item.companyBranchId,
              unitPrice: item.unitPrice ?? fetched.price,
              availableQuantity: fetched.quantity,
              product: fetched
            };
          }
          return {
            ...item,
            product: toProductFromCartItem(item)
          };
        });
        this.isLoading = false;
        this.loadBranchInfo();
      },
      error: () => {
        this.enrichedItems = normalizedItems.map(item => ({
          ...item,
          product: toProductFromCartItem(item)
        }));
        this.isLoading = false;
      }
    });
  }

  private loadBranchInfo(): void {
    // Unikal filial ID larini olish
    const branchIds = new Set<number>();
    this.enrichedItems.forEach(item => {
      const bId = item.product?.companyBranchId || item.companyBranchId;
      if (bId) {
        branchIds.add(bId);
      }
    });

    if (branchIds.size === 0) return;

    // Har bir filial uchun ma'lumot olish (xato bo'lsa yashirin o'tkazamiz)
    this.cartBranches = [];
    branchIds.forEach(branchId => {
      this.companyService.getBranchById(branchId).subscribe({
        next: (branch) => {
          if (branch && !this.cartBranches.find(b => b.id === branch.id)) {
            this.cartBranches.push(branch);
          }
        },
        error: () => {
          // 403 yoki boshqa xato - yashirin o'tkazamiz
          // Filial ma'lumoti yuklanmasa ham savat ishlayveradi
        }
      });
    });
  }

  toggleBranchDetails(): void {
    this.tg.hapticImpact('light');
    this.showBranchDetails = !this.showBranchDetails;
  }

  openBranchOnMap(branch: CompanyBranch): void {
    this.tg.hapticImpact('light');

    // Koordinatalar bo'lsa - modal xarita ochish
    if (branch.latitude && branch.longitude) {
      this.viewingBranch = branch;
      this.showBranchMapModal = true;

      // Xaritani keyingi renderda yaratish
      setTimeout(() => this.initBranchMap(), 100);
    } else {
      // Koordinatalar yo'q - tashqi xaritada manzil bo'yicha qidirish
      const encodedAddress = encodeURIComponent(branch.address || branch.name);
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodedAddress}`, '_blank');
    }
  }

  private initBranchMap(): void {
    if (!this.viewingBranch?.latitude || !this.viewingBranch?.longitude) return;

    // Oldingi xaritani tozalash
    if (this.branchMap) {
      this.branchMap.remove();
    }

    const location = {
      latitude: this.viewingBranch.latitude,
      longitude: this.viewingBranch.longitude
    };

    this.branchMap = this.mapService.createMap(this.branchMapId, location, 16);
    this.mapService.addBranchMarker(this.branchMap, this.viewingBranch, false);
  }

  closeBranchMapModal(): void {
    this.showBranchMapModal = false;
    this.viewingBranch = null;

    if (this.branchMap) {
      this.branchMap.remove();
      this.branchMap = undefined;
    }
  }

  getDirectionsUrl(branch: CompanyBranch): string {
    return `https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`;
  }

  get totalItemsCount(): number {
    return this.enrichedItems.reduce((acc, i) => acc + (i.quantity || 1), 0);
  }

  get totalPrice(): number {
    return this.enrichedItems.reduce((acc, i) => {
      const price = i.product?.price ?? i.unitPrice ?? 0;
      return acc + (price * (i.quantity || 1));
    }, 0);
  }

  get displayGrandTotal(): number {
    // Delivery (cash or card): use API result if available
    if (this.isDelivery && this.deliveryFeeResult?.isAvailable) {
      return this.deliveryFeeResult.grandTotal;
    }
    // Pickup, or the fee is not known yet: items total
    return this.totalPrice;
  }

  get isCheckoutDisabled(): boolean {
    // Card mode: requires receipt file
    if (this.checkoutMode === 'card' && !this.selectedReceiptFile) {
      return true;
    }
    // Delivery (cash or card): requires valid delivery location and available delivery
    if (this.isDelivery) {
      if (!this.deliveryLocation) return true;
      if (this.isCalculatingDelivery) return true;
      if (this.deliveryFeeError) return true;
      if (!this.deliveryFeeResult?.isAvailable) return true;
    }
    return false;
  }

  // --- Qabul qilish (yetkazish / olib ketish) va yetkazishda to'lov usuli ---

  readonly fulfilmentOptions: ChoiceTile[] = [
    { value: 'delivery', title: 'Yetkazish', hint: 'Manzilingizga', icon: ICONS.truck },
    { value: 'pickup', title: 'Olib ketish', hint: 'Filialdan', icon: ICONS.store }
  ];

  readonly paymentOptions: ChoiceTile[] = [
    { value: 'cash_delivery', title: 'Naqd', hint: 'Kuryerga', icon: ICONS.cash },
    { value: 'card', title: 'Karta', hint: 'Chek yuklab', icon: ICONS.card }
  ];

  /** Olib ketishdan yetkazishga qaytganda oldingi to'lov tanlovi saqlanib qoladi. */
  private deliveryPayment: CheckoutMode = 'cash_delivery';

  get isDelivery(): boolean {
    return this.checkoutMode !== 'pickup';
  }

  selectFulfilment(value: string): void {
    this.checkoutMode = value === 'pickup' ? 'pickup' : this.deliveryPayment;
  }

  selectPayment(value: string): void {
    this.deliveryPayment = value === 'card' ? 'card' : 'cash_delivery';
    this.checkoutMode = this.deliveryPayment;
  }

  // --- Faqat ko'rinish uchun yordamchilar (buyurtma mantig'iga tegmaydi) ---

  @ViewChild(CardPaymentComponent) private cardPayment?: CardPaymentComponent;
  @ViewChild('orderBar', { read: ElementRef }) private orderBar?: ElementRef<HTMLElement>;

  trackByProductId(_: number, item: EnrichedCartItem): number {
    return item.productId;
  }

  get hasUnknownPrice(): boolean {
    return this.enrichedItems.some(i => (i.product?.price ?? i.unitPrice) == null);
  }

  get deliveryState(): 'free' | 'paid' | 'calculating' | 'error' | 'unknown' {
    if (!this.isDelivery) return 'free';
    if (!this.deliveryLocation) return 'unknown';
    if (this.isCalculatingDelivery) return 'calculating';
    if (this.deliveryFeeError) return 'error';
    if (!this.deliveryFeeResult) return 'unknown';
    return this.deliveryFeeResult.deliveryFee > 0 ? 'paid' : 'free';
  }

  get orderBarCaption(): string {
    const deliveryKnown = this.deliveryState === 'free' || this.deliveryState === 'paid';
    return deliveryKnown ? 'Umumiy summa' : 'Yetkazishsiz';
  }

  /** Pastki tugma doim keyingi qadamni ko'rsatadi: manzil, chek yoki buyurtma. */
  get orderAction(): { step: 'address' | 'fee' | 'receipt' | 'order'; label: string; busy: boolean } {
    if (this.isPlacingOrder) {
      return { step: 'order', label: 'Yuborilmoqda...', busy: true };
    }
    // Miqdor serverda saqlanguncha eski summa bilan buyurtma berilmasin
    if (this.isDelivery && this.deliveryLocation && (this.updatingProductId !== null || this.removingProductId !== null)) {
      return { step: 'fee', label: 'Hisoblanmoqda...', busy: true };
    }
    if (!this.isCheckoutDisabled) {
      return { step: 'order', label: 'Buyurtma berish', busy: false };
    }
    if (!this.deliveryLocation) {
      return { step: 'address', label: 'Manzilni tanlash', busy: false };
    }
    if (this.isCalculatingDelivery) {
      return { step: 'fee', label: 'Hisoblanmoqda...', busy: true };
    }
    if (this.deliveryFeeError) {
      return { step: 'address', label: "Manzilni o'zgartirish", busy: false };
    }
    if (!this.deliveryFeeResult?.isAvailable) {
      return { step: 'fee', label: 'Narxni hisoblash', busy: false };
    }
    return { step: 'receipt', label: 'Chekni yuklash', busy: false };
  }

  runOrderAction(): void {
    switch (this.orderAction.step) {
      case 'address':
        this.openLocationPicker();
        break;
      case 'fee':
        this.retryDeliveryFee();
        break;
      case 'receipt':
        this.cardPayment?.promptReceipt(
          this.orderBar?.nativeElement.getBoundingClientRect().top ?? window.innerHeight
        );
        break;
      case 'order':
        this.checkout();
        break;
    }
  }

  /** Yetkazish narxini shu manzil uchun qayta so'raydi (mavjud so'rovning o'zi). */
  retryDeliveryFee(): void {
    if (this.deliveryLocation) {
      this.fetchDeliveryFee(this.deliveryLocation.latitude, this.deliveryLocation.longitude);
    }
  }

  getAvailableStock(item: EnrichedCartItem): number | null {
    const stock = item.availableQuantity ?? item.product?.quantity;
    return typeof stock === 'number' && stock >= 0 ? stock : null;
  }

  isMaxQuantityReached(item: EnrichedCartItem): boolean {
    const stock = this.getAvailableStock(item);
    return stock !== null && item.quantity >= stock;
  }

  isStockExceeded(item: EnrichedCartItem): boolean {
    const stock = this.getAvailableStock(item);
    return stock !== null && item.quantity > stock;
  }

  private syncAvailableStockFromError(item: EnrichedCartItem, err: unknown): void {
    const msg = (err as any)?.message || (err as any)?.error?.message || '';
    const match = typeof msg === 'string' ? msg.match(/Mavjud:\s*(\d+)/i) : null;
    if (!match) return;

    const stock = parseInt(match[1], 10);
    if (Number.isNaN(stock) || stock < 0) return;

    item.availableQuantity = stock;
    if (item.product) {
      item.product.quantity = stock;
    }
  }

  updateQuantity(item: EnrichedCartItem, newQuantity: number): void {
    if (newQuantity < 1 || this.updatingProductId === item.productId) return;

    const availableStock = this.getAvailableStock(item);
    if (newQuantity > item.quantity && availableStock !== null && newQuantity > availableStock) {
      this.notification.warning(`Omborda faqat ${availableStock} dona mahsulot mavjud.`);
      return;
    }

    let targetQuantity = newQuantity;
    if (newQuantity < item.quantity && availableStock !== null && availableStock > 0 && newQuantity > availableStock) {
      targetQuantity = availableStock;
    }

    const previousQuantity = item.quantity;
    this.updatingProductId = item.productId;
    const customerId = this.authState.currentCustomerId();

    // Optimistic local update
    item.quantity = targetQuantity;

    this.cartService.updateQuantity(customerId, item.productId, targetQuantity).subscribe({
      next: () => {
        this.updatingProductId = null;
        // Recalculate delivery fee when cart changes
        this.triggerDeliveryFeeCalculation();
      },
      error: (err) => {
        item.quantity = previousQuantity;
        this.syncAvailableStockFromError(item, err);
        this.updatingProductId = null;
      }
    });
  }

  removeItem(item: EnrichedCartItem): void {
    if (this.removingProductId === item.productId) return;

    this.removingProductId = item.productId;
    const customerId = this.authState.currentCustomerId();
    const previousItems = [...this.enrichedItems];
    this.enrichedItems = this.enrichedItems.filter(i => i.productId !== item.productId);

    this.cartService.removeItem(customerId, item.productId).subscribe({
      next: () => {
        this.removingProductId = null;
        this.notification.success("Mahsulot savatdan olib tashlandi.");
        // Recalculate delivery fee when cart changes
        this.triggerDeliveryFeeCalculation();
      },
      error: () => {
        this.removingProductId = null;
        this.enrichedItems = previousItems;
      }
    });
  }

  copyCardNumber(num: string): void {
    navigator.clipboard.writeText(num);
    this.notification.success('Karta raqami nusxalandi: ' + num);
  }

  onReceiptFileSelected(event: any): void {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file) return;

    const allowedExt = ['.jpg', '.jpeg', '.png', '.pdf'];
    const lower = file.name.toLowerCase();
    if (!allowedExt.some(ext => lower.endsWith(ext))) {
      this.notification.error('Faqat JPG, JPEG, PNG yoki PDF fayl yuklash mumkin.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.notification.error('Fayl hajmi 5MB dan oshmasligi kerak!');
      return;
    }

    this.selectedReceiptFile = file;
    if (!lower.endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => {
        this.selectedReceiptPreview = reader.result as string;
      };
      reader.readAsDataURL(file);
    } else {
      this.selectedReceiptPreview = null;
    }
  }

  removeReceiptFile(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.selectedReceiptFile = null;
    this.selectedReceiptPreview = null;
  }

  checkout(): void {
    if (!this.authState.isAuthenticated()) {
      this.notification.warning("Buyurtmani rasmiylashtirish uchun avval tizimga kiring yoki ro'yxatdan o'ting!");
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/cart' } });
      return;
    }

    const mode = this.checkoutMode;
    if (mode === 'card' && !this.selectedReceiptFile) {
      this.notification.error("Karta orqali to'lov uchun chek rasmini yuklang!");
      return;
    }

    if (mode !== 'pickup') {
      if (!this.deliveryLocation) {
        this.notification.warning("Iltimos, xaritadan yetkazib berish manzilini tanlang!");
        this.openLocationPicker();
        return;
      }
      if (!this.deliveryFeeResult?.isAvailable) {
        this.notification.error(this.deliveryFeeError || "Ushbu manzilga yetkazib berish mavjud emas!");
        return;
      }
    }

    this.isPlacingOrder = true;
    const payMethod: 'Cash' | 'CardTransfer' = mode === 'card' ? 'CardTransfer' : 'Cash';
    const userNote = this.paymentNote.trim();
    const parts: string[] = [];
    if (mode === 'pickup') {
      parts.push(PICKUP_LABEL);
    } else if (mode === 'cash_delivery' && this.deliveryLocation?.address) {
      parts.push(`Manzil: ${this.deliveryLocation.address}`);
    }
    if (userNote) {
      parts.push(userNote);
    }
    const note = parts.length > 0 ? parts.join(' | ') : undefined;

    const orderDto: CreateOrderDto | undefined =
      mode !== 'pickup' && this.deliveryLocation
        ? {
            deliveryAddress: this.deliveryLocation.address,
            deliveryLatitude: this.deliveryLocation.latitude,
            deliveryLongitude: this.deliveryLocation.longitude,
            ...(userNote ? { deliveryNotes: userNote } : {})
          }
        : mode === 'pickup'
          ? {
              deliveryAddress: PICKUP_LABEL,
              ...(userNote ? { deliveryNotes: userNote } : {})
            }
          : userNote
            ? { deliveryNotes: userNote }
            : undefined;

    // 1. Agar CardTransfer bo'lsa, avval chek yuklanadi (muvaffaqiyatsiz bo'lsa buyurtma yaratilmaydi)
    const upload$ = payMethod === 'CardTransfer' && this.selectedReceiptFile
      ? this.paymentService.uploadReceipt(this.selectedReceiptFile)
      : of(undefined as string | undefined);

    upload$.pipe(
      switchMap((chekUrl) =>
        // TODO: Backend Order/Create to'g'ridan-to'g'ri orderId qaytarsa, getMyOrdersPaged chaqiruvi shart bo'lmaydi
        this.orderService.createOrder(orderDto).pipe(
          switchMap(() => this.orderService.getMyOrdersPaged(1, 5)),
          switchMap((paged) => {
            const latestOrder = (paged.items || [])[0];
            if (!latestOrder?.id) {
              return of(null);
            }
            return this.paymentService.createPayment({
              orderId: latestOrder.id,
              paymentMethod: payMethod,
              ...(chekUrl ? { chekUrl } : {}),
              ...(note ? { transactionNote: note } : {})
            });
          })
        )
      )
    ).subscribe({
      next: () => {
        this.isPlacingOrder = false;
        this.createdCheckoutMode = mode;
        this.selectedReceiptFile = null;
        this.selectedReceiptPreview = null;
        this.paymentNote = '';
        this.cartService.clearLocalCart();
        this.showSuccessModal = true;
      },
      error: (err) => {
        this.isPlacingOrder = false;
        this.notification.error(err?.error?.message || err?.message || "Buyurtma berishda xatolik yuz berdi.");
      }
    });
  }

  closeSuccessModal(): void {
    this.showSuccessModal = false;
    this.router.navigate(['/orders']);
  }

  goToOrders(): void {
    this.showSuccessModal = false;
    this.router.navigate(['/orders']);
  }

  goToProducts(): void {
    this.showSuccessModal = false;
    this.router.navigate(['/products']);
  }

  // Location picker methods
  openLocationPicker(): void {
    this.showLocationPicker = true;
  }

  closeLocationPicker(): void {
    this.showLocationPicker = false;
  }

  onLocationSelected(location: SelectedLocation): void {
    this.deliveryLocation = location;
    this.showLocationPicker = false;
    this.notification.success('Yetkazib berish manzili saqlandi!');
    // Trigger delivery fee calculation
    this.triggerDeliveryFeeCalculation();
  }
}
