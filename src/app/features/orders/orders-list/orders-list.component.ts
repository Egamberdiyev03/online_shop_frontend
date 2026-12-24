import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import * as L from 'leaflet';
import { Order, OrderItem, OrderStatus, OrderFilter, OrderStatusCounts, OrderPaymentFilter, parseOrderStatus } from '../../../core/models/order.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { Company } from '../../../core/models/company.model';
import { Payment, PaymentStatus, PaymentStatusLabels, PagedResult, parsePaymentStatus } from '../../../core/models/payment.model';
import { Customer } from '../../../core/models/customer.model';
import { OrderService } from '../../../core/services/order.service';
import { CompanyService } from '../../../core/services/company.service';
import { isPaidAtBranch, isPickupOrder } from '../../../core/utils/pickup.utils';
import { PaymentService } from '../../../core/services/payment.service';
import { CustomerService } from '../../../core/services/customer.service';
import { TelegramService } from '../../../core/services/telegram.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { CommentService } from '../../../core/services/comment.service';
import { CurierService } from '../../../core/services/curier.service';
import { MapService, MapLocation, RouteEstimate } from '../../../core/services/map.service';
import { CurierResponseDto, TransportTypeLabels, TransportTypeIcons } from '../../../core/models/curier.model';
import { CreateCommentDto } from '../../../core/models/comment.model';
import { StatusChipsComponent } from '../../../shared/components/status-chips/status-chips.component';
import { OrderFiltersComponent } from '../../../shared/components/order-filters/order-filters.component';
import { getVisiblePages } from '../../../core/utils/pagination.utils';
import { PayModalComponent } from './components/pay-modal/pay-modal.component';
import { PaymentReviewModalComponent } from './components/payment-review-modal/payment-review-modal.component';
import { AssignCurierModalComponent } from './components/assign-curier-modal/assign-curier-modal.component';
import { CurierInfoModalComponent } from './components/curier-info-modal/curier-info-modal.component';
import { TrackCurierModalComponent } from './components/track-curier-modal/track-curier-modal.component';
import { ReceiptViewerModalComponent } from './components/receipt-viewer-modal/receipt-viewer-modal.component';
import { CancelOrderModalComponent } from './components/cancel-order-modal/cancel-order-modal.component';
import { CommentModalComponent } from './components/comment-modal/comment-modal.component';
import { MyOrdersTabsComponent } from './components/my-orders-tabs/my-orders-tabs.component';
import { OrdersEmptyStatesComponent } from './components/orders-empty-states/orders-empty-states.component';
import { OrdersPaginationComponent } from './components/orders-pagination/orders-pagination.component';
import { LoadMoreComponent } from './components/load-more/load-more.component';
import { PastOrderRowComponent } from './components/past-order-row/past-order-row.component';
import { OrdersSkeletonComponent } from './components/orders-skeleton/orders-skeleton.component';
import { OrderCardComponent } from './components/order-card/order-card.component';

@Component({
  selector: 'app-orders-list',
  standalone: true,
  imports: [
    CommonModule,
    OrdersSkeletonComponent,
    StatusChipsComponent,
    OrderFiltersComponent,
    PayModalComponent,
    PaymentReviewModalComponent,
    AssignCurierModalComponent,
    CurierInfoModalComponent,
    TrackCurierModalComponent,
    ReceiptViewerModalComponent,
    CancelOrderModalComponent,
    CommentModalComponent,
    MyOrdersTabsComponent,
    OrdersEmptyStatesComponent,
    OrdersPaginationComponent,
    LoadMoreComponent,
    PastOrderRowComponent,
    OrderCardComponent
  ],
  templateUrl: './orders-list.component.html',
  styleUrls: ['./orders-list.component.css']
})
export class OrdersListComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);
  private companyService = inject(CompanyService);
  public paymentService = inject(PaymentService);
  public customerService = inject(CustomerService);
  public authState = inject(AuthStateService);
  private notification = inject(NotificationService);
  private mapService = inject(MapService);
  private telegramService = inject(TelegramService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  Math = Math;
  OrderStatus = OrderStatus;
  PaymentStatus = PaymentStatus;
  viewMode: 'my' | 'all' = 'my';

  // Raw orders loaded from backend
  allOrders: Order[] = [];
  // For backwards compatibility
  orders: Order[] = [];
  // Filtered orders list (before client pagination slice)
  filteredOrders: Order[] = [];
  // Current displayed orders for the UI
  paginatedOrders: Order[] = [];

  branches: CompanyBranch[] = [];
  companies: Company[] = [];
  availableBranches: CompanyBranch[] = [];
  customersMap: Map<number, Customer> = new Map();

  isLoading = true;
  hasError = false;
  errorMessage = '';

  // Pagination state (server-side)
  displayedCount = 10;
  totalPages = 1;
  currentPage = 1;
  pageSize = 10;
  totalItems = 0;
  hasPreviousPage = false;
  hasNextPage = false;
  private branchesLoaded = false;
  private lastStatusCountKey = '';
  private skipNextQueryReload = false;

  // Active filter state
  orderFilter: OrderFilter = {
    status: null,
    search: null,
    branchId: null,
    companyId: null,
    curierProfileId: null,
    dateFrom: null,
    dateTo: null,
    paymentStatus: 'all',
    sortBy: 'createdAt_desc',
    pageNumber: 1,
    pageSize: 10
  };

  filterCuriers: { id: number; name: string }[] = [];

  // Status counts (calculated over all customer/role orders, independent of active filters)
  statusCounts: OrderStatusCounts = {
    all: 0,
    pending: 0,
    confirmed: 0,
    assigned: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    failed: 0
  };

  // Payments map: orderId -> Payment
  orderPayments: Map<number, Payment> = new Map();

  // Customer Pay Modal state
  showPayModal = false;
  currentOrderForPay: Order | null = null;
  customerPaymentMethod: 'CardTransfer' | 'Cash' = 'CardTransfer';
  selectedReceiptFile: File | null = null;
  selectedFilePreview: string | null = null;
  payTransactionNote = '';
  isSubmittingPay = false;
  currentOrderExistingChekUrl: string | null = null;

  // Assign Curier Modal state
  private curierService = inject(CurierService);
  showAssignCurierModal = false;
  orderForAssignCurier: Order | null = null;
  availableCuriers: CurierResponseDto[] = [];
  selectedCurierId: number = 0;
  isLoadingCuriers = false;
  isAssigningCurier = false;

  // Curier Info Modal state
  showCurierInfoModal = false;
  curierInfoOrder: Order | null = null;

  // Track Curier Live Map Modal state (Admin only)
  showTrackCurierModal = false;
  trackingOrder: Order | null = null;
  trackedCurier: CurierResponseDto | null = null;
  isLoadingTrack = false;
  trackLastUpdated: Date | null = null;
  trackEstimate: RouteEstimate | null = null;
  trackLegLabel = '';
  failedCurierAvatarIds = new Set<number>();
  private trackTimer: any = null;
  private trackMap?: L.Map;
  private trackCurierMarker?: L.Marker;
  private trackBranchMarker?: L.Marker;
  private trackDeliveryMarker?: L.Marker;
  private trackRouteLayer?: L.Polyline;
  private trackBoundsFitted = false;
  private lastRouteKey = '';
  private lastRouteCurierLoc: MapLocation | null = null;
  private trackSessionId = 0;

  // Admin Review Modal state
  showAdminPaymentModal = false;
  adminReviewOrder: Order | null = null;
  adminReviewPayment: Payment | null = null;
  adminRejectReason = '';
  showRejectReasonInput = false;
  rejectReasonHasError = false;
  isAdminProcessingPayment = false;
  adminPaymentMethod: 'Cash' | 'CardTransfer' = 'Cash';
  adminPaymentNote = '';

  // Receipt Viewer Modal state
  showReceiptViewerModal = false;
  viewingReceiptUrl = '';

  // Cancel modal state (Matching UI Spec: ### Buyurtmani bekor qilasizmi?)
  showCancelModal = false;
  orderToCancel: Order | null = null;
  isCancelling = false;

  // Comment modal state
  private commentService = inject(CommentService);
  showCommentModal = false;
  orderForComment: Order | null = null;
  selectedProductForComment: OrderItem | null = null;
  commentStarRating = 5;
  commentContent = '';
  isSubmittingComment = false;

  // === SuperAdmin Qo'lda o'zgartirish menyusi ===
  overrideMenuOrderId: number | null = null;
  overrideNewStatus: OrderStatus | null = null;
  overrideReason = '';
  overrideError = false;
  readonly overrideStatusOptions: OrderStatus[] = [
    OrderStatus.Pending,
    OrderStatus.Confirmed,
    OrderStatus.AssignedToCourier,
    OrderStatus.Shipped,
    OrderStatus.Delivered,
    OrderStatus.Cancelled,
    OrderStatus.DeliveryFailed
  ];

  // === Double-click himoyasi va bekor qilish sababi ===
  actionInProgress = new Set<number>();
  cancelReason = '';
  cancelReasonError = false;

  // === NEW TAB SYSTEM STATE (Faol / Eski) ===
  readonly ORDERS_PAGE_SIZE = 10;
  readonly ACTIVE_STATUSES = [OrderStatus.Pending, OrderStatus.Confirmed, OrderStatus.AssignedToCourier, OrderStatus.Shipped];
  readonly PAST_STATUSES = [OrderStatus.Delivered, OrderStatus.Cancelled, OrderStatus.DeliveryFailed];

  activeTab: 'active' | 'past' = 'active';
  activeOrders: Order[] = [];
  pastOrders: Order[] = [];
  pastFilterStatus: 'all' | 'delivered' | 'cancelled' = 'all';
  serverMyPagedActive = false;
  displayedActiveCount = 10;
  displayedPastCount = 10;
  expandedOrderIds: Set<number> = new Set();
  highlightedOrderId: number | null = null;
  private inFlightCustomerIds: Set<number> = new Set();

  get hasActiveMyFilters(): boolean {
    const f = this.orderFilter;
    return !!(
      (f.search && f.search.trim()) ||
      (f.branchId !== null && f.branchId !== undefined) ||
      f.dateFrom ||
      f.dateTo ||
      (f.paymentStatus && f.paymentStatus !== 'all') ||
      (f.sortBy && f.sortBy !== 'createdAt_desc')
    );
  }

  get hasActiveAdminFilters(): boolean {
    const f = this.orderFilter;
    return !!(
      (f.status !== null && f.status !== undefined) ||
      (f.search && f.search.trim()) ||
      (!this.authState.isBranchManager() && f.branchId !== null && f.branchId !== undefined) ||
      f.companyId ||
      f.curierProfileId ||
      f.dateFrom ||
      f.dateTo ||
      (f.paymentStatus && f.paymentStatus !== 'all') ||
      (f.sortBy && f.sortBy !== 'createdAt_desc')
    );
  }

  get myActiveCount(): number {
    if (this.serverMyPagedActive) {
      return this.statusCounts.pending + this.statusCounts.confirmed + this.statusCounts.assigned + this.statusCounts.shipped;
    }
    return this.activeOrders.length;
  }

  get myDeliveredCount(): number {
    return this.serverMyPagedActive ? this.statusCounts.delivered : this.deliveredCount;
  }

  get myCancelledCount(): number {
    return this.serverMyPagedActive ? (this.statusCounts.cancelled + this.statusCounts.failed) : this.cancelledCount;
  }

  get myPastTotalCount(): number {
    return this.serverMyPagedActive ? (this.myDeliveredCount + this.myCancelledCount) : this.pastOrders.length;
  }

  get filteredPastOrders(): Order[] {
    if (this.pastFilterStatus === 'all') return this.pastOrders;
    if (this.pastFilterStatus === 'delivered') {
      return this.pastOrders.filter(o => parseOrderStatus(o.status) === OrderStatus.Delivered);
    }
    return this.pastOrders.filter(o => {
      const st = parseOrderStatus(o.status);
      return st === OrderStatus.Cancelled || st === OrderStatus.DeliveryFailed;
    });
  }

  get displayedActiveOrders(): Order[] {
    return this.activeOrders.slice(0, this.displayedActiveCount);
  }

  get displayedPastOrders(): Order[] {
    return this.serverMyPagedActive ? this.paginatedOrders : this.filteredPastOrders.slice(0, this.displayedPastCount);
  }

  get deliveredCount(): number {
    return this.pastOrders.filter(o => parseOrderStatus(o.status) === OrderStatus.Delivered).length;
  }

  get cancelledCount(): number {
    return this.pastOrders.filter(o => {
      const st = parseOrderStatus(o.status);
      return st === OrderStatus.Cancelled || st === OrderStatus.DeliveryFailed;
    }).length;
  }

  get showBranchDropdown(): boolean {
    return !this.authState.isBranchManager();
  }

  get showCompanyDropdown(): boolean {
    return this.authState.isSuperAdmin();
  }

  ngOnInit(): void {
    this.parseFiltersFromUrl();
    if (this.route.snapshot.queryParams['tab'] === 'past' || this.route.snapshot.queryParams['tab'] === 'active') {
      this.activeTab = this.route.snapshot.queryParams['tab'];
    }
    this.loadBranches();
    this.loadCompanies();
    this.loadFilterCuriers();

    if (this.authState.isAdminMode() || this.authState.isAdminRole()) {
      this.viewMode = 'all';
    }
    if (this.authState.isBranchManager()) {
      this.orderFilter.branchId = this.authState.userBranchId();
      this.viewMode = 'all';
    }

    let isFirstEmission = true;
    // Subscribe to query params changes (back/forward navigation & deep-linking support)
    this.route.queryParams.subscribe(params => {
      if (isFirstEmission) {
        isFirstEmission = false;
        return;
      }
      if (this.skipNextQueryReload) {
        this.skipNextQueryReload = false;
        return;
      }
      this.applyParamsToFilter(params);
      if (this.viewMode === 'my') {
        const tab = params['tab'];
        if (tab === 'past' || tab === 'active') {
          this.activeTab = tab;
        }
      }
      this.loadOrders();
    });

    this.loadOrders();
  }

  ngOnDestroy(): void {
    this.stopTrackTimer();
    this.destroyTrackCurierMap();
  }

  // === TAB SYSTEM METHODS ===
  setActiveTab(tab: 'active' | 'past'): void {
    this.activeTab = tab;
    this.currentPage = 1;
    if (tab === 'active') {
      this.displayedActiveCount = this.ORDERS_PAGE_SIZE;
      const wasServerPaged = this.serverMyPagedActive;
      this.serverMyPagedActive = false;
      this.syncTabToUrl();
      if (wasServerPaged) {
        this.loadOrders();
      }
    } else {
      this.displayedPastCount = this.ORDERS_PAGE_SIZE;
      this.pastFilterStatus = 'all';
      this.serverMyPagedActive = false;
      this.syncTabToUrl();
    }
  }

  setPastFilter(status: 'all' | 'delivered' | 'cancelled'): void {
    this.pastFilterStatus = status;
    this.currentPage = 1;
    this.displayedPastCount = this.ORDERS_PAGE_SIZE;
    if (this.viewMode === 'my') {
      if (status === 'delivered' && !this.hasActiveMyFilters) {
        this.loadOrders();
      } else if (this.serverMyPagedActive) {
        this.serverMyPagedActive = false;
        this.loadOrders();
      }
    }
  }

  loadMoreActive(): void {
    this.displayedActiveCount += this.ORDERS_PAGE_SIZE;
  }

  loadMorePast(): void {
    this.displayedPastCount += this.ORDERS_PAGE_SIZE;
  }

  toggleOrderExpand(orderId: number): void {
    if (this.expandedOrderIds.has(orderId)) {
      this.expandedOrderIds.delete(orderId);
    } else {
      this.expandedOrderIds.add(orderId);
    }
  }

  private splitOrdersByType(autoSwitchEmptyActive = true): void {
    const filterCopy: OrderFilter = {
      ...this.orderFilter,
      status: null,
      pageSize: 999999,
      pageNumber: 1
    };
    const filtered = this.orderService.filterOrders(this.allOrders, filterCopy, this.orderPayments).items;

    this.activeOrders = filtered.filter(o => this.ACTIVE_STATUSES.includes(parseOrderStatus(o.status)));
    this.pastOrders = filtered.filter(o => this.PAST_STATUSES.includes(parseOrderStatus(o.status)));

    // Auto-switch to 'past' tab on initial load if no active orders but has past orders
    if (autoSwitchEmptyActive && !this.highlightedOrderId && this.activeOrders.length === 0 && this.pastOrders.length > 0) {
      this.activeTab = 'past';
    }
  }

  private focusTargetOrderIfNeeded(): void {
    const targetId = this.highlightedOrderId;
    if (!targetId) return;

    const currentList = this.viewMode === 'my' ? this.allOrders : this.paginatedOrders;
    const targetOrder = currentList.find(o => o.id === targetId);
    if (!targetOrder) {
      if (this.viewMode === 'all' && this.isServerPagedCurrentRequest()) {
        this.orderService.getById(targetId).subscribe({
          next: (fetched) => {
            if (!fetched) return;
            if (!this.paginatedOrders.some(o => o.id === fetched.id)) {
              this.paginatedOrders = [fetched, ...this.paginatedOrders];
              this.allOrders = [fetched, ...this.allOrders];
              this.orders = this.paginatedOrders;
              this.enrichPageCustomers(this.paginatedOrders);
              if (fetched.payment) {
                this.orderPayments.set(fetched.id, this.paymentService.normalizePayment(fetched.payment));
              }
            }
            setTimeout(() => {
              document.getElementById(`order-card-${targetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 120);
          },
          error: () => {}
        });
      }
      return;
    }

    if (this.viewMode === 'my') {
      const st = parseOrderStatus(targetOrder.status);
      if (this.PAST_STATUSES.includes(st)) {
        this.activeTab = 'past';
        this.pastFilterStatus = 'all';
        this.expandedOrderIds.add(targetId);
        const idx = this.filteredPastOrders.findIndex(o => o.id === targetId);
        if (idx >= 0 && idx >= this.displayedPastCount) {
          this.displayedPastCount = idx + this.ORDERS_PAGE_SIZE;
        }
      } else {
        this.activeTab = 'active';
        const idx = this.activeOrders.findIndex(o => o.id === targetId);
        if (idx >= 0 && idx >= this.displayedActiveCount) {
          this.displayedActiveCount = idx + this.ORDERS_PAGE_SIZE;
        }
      }
    }

    setTimeout(() => {
      const el = document.getElementById(`order-card-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  }

  private syncTabToUrl(): void {
    if (this.viewMode !== 'my') return;

    this.skipNextQueryReload = true;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: this.activeTab },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private parseFiltersFromUrl(): void {
    const params = this.route.snapshot.queryParams;
    this.applyParamsToFilter(params);
  }

  private applyParamsToFilter(params: any): void {
    if (params['status'] !== undefined && params['status'] !== null && params['status'] !== '') {
      const parsedStatus = Number(params['status']);
      this.orderFilter.status = isNaN(parsedStatus) ? null : parsedStatus;
    } else {
      this.orderFilter.status = null;
    }

    if (params['orderId'] !== undefined && params['orderId'] !== null && params['orderId'] !== '') {
      const parsedId = Number(params['orderId']);
      this.highlightedOrderId = !isNaN(parsedId) && parsedId > 0 ? parsedId : null;
    } else {
      this.highlightedOrderId = null;
    }

    this.orderFilter.search = params['search'] || null;
    if (params['branchId'] || params['branch']) {
      this.orderFilter.branchId = Number(params['branchId'] || params['branch']);
    } else if (!this.authState.isBranchManager()) {
      this.orderFilter.branchId = null;
    }
    this.orderFilter.companyId = params['companyId'] ? Number(params['companyId']) : null;
    this.orderFilter.curierProfileId = params['curierProfileId'] ? Number(params['curierProfileId']) : null;
    this.orderFilter.dateFrom = params['dateFrom'] || null;
    this.orderFilter.dateTo = params['dateTo'] || null;
    this.orderFilter.paymentStatus = params['paymentStatus'] || 'all';
    this.orderFilter.sortBy = params['sortBy'] || 'createdAt_desc';

    const requestedSize = Number(params['pageSize'] || params['size']);
    if (!isNaN(requestedSize) && requestedSize > 0) {
      this.pageSize = Math.min(requestedSize, 50);
      this.orderFilter.pageSize = this.pageSize;
    }
    const requestedPage = Number(params['page']);
    if (!isNaN(requestedPage) && requestedPage > 0) {
      this.currentPage = requestedPage;
      this.orderFilter.pageNumber = requestedPage;
    } else {
      this.currentPage = 1;
      this.orderFilter.pageNumber = 1;
    }
  }

  private syncUrlWithFilters(): void {
    const queryParams: any = {};

    if (this.viewMode === 'my') {
      queryParams['tab'] = this.activeTab;
    }
    if (this.orderFilter.status !== null && this.orderFilter.status !== undefined) {
      queryParams['status'] = this.orderFilter.status;
    }
    if (this.orderFilter.search) {
      queryParams['search'] = this.orderFilter.search;
    }
    if (this.orderFilter.branchId && !this.authState.isBranchManager()) {
      queryParams['branchId'] = this.orderFilter.branchId;
    }
    if (this.orderFilter.companyId) {
      queryParams['companyId'] = this.orderFilter.companyId;
    }
    if (this.orderFilter.curierProfileId) {
      queryParams['curierProfileId'] = this.orderFilter.curierProfileId;
    }
    if (this.orderFilter.dateFrom) {
      queryParams['dateFrom'] = this.orderFilter.dateFrom;
    }
    if (this.orderFilter.dateTo) {
      queryParams['dateTo'] = this.orderFilter.dateTo;
    }
    if (this.orderFilter.paymentStatus && this.orderFilter.paymentStatus !== 'all') {
      queryParams['paymentStatus'] = this.orderFilter.paymentStatus;
    }
    if (this.orderFilter.sortBy && this.orderFilter.sortBy !== 'createdAt_desc') {
      queryParams['sortBy'] = this.orderFilter.sortBy;
    }
    if (this.pageSize !== 10) {
      queryParams['pageSize'] = this.pageSize;
    }
    if (this.currentPage > 1) {
      queryParams['page'] = this.currentPage;
    }

    this.skipNextQueryReload = true;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: '',
      replaceUrl: true
    });
  }

  setViewMode(mode: 'my' | 'all'): void {
    // Admin rollari xarid qilmaydi, faqat 'all' ko'rinishi ruxsat etiladi
    this.viewMode = (this.authState.isAdminRole() || this.authState.isAdminMode()) ? 'all' : mode;
    this.currentPage = 1;
    this.closeOverrideMenu();
    this.loadOrders();
  }

  loadCompanies(): void {
    if (this.authState.isSuperAdmin()) {
      this.companyService.getAllCompanies().subscribe({
        next: (companies: Company[]) => {
          this.companies = companies || [];
        },
        error: () => { }
      });
    }
  }

  loadFilterCuriers(): void {
    if (!this.authState.isAdminRole() && !this.authState.isAdminMode()) return;
    const filters: Record<string, string> = {};
    if (this.authState.isBranchManager() && this.authState.userBranchId()) {
      filters['CompanyBranchId'] = String(this.authState.userBranchId());
    }
    this.curierService.fetchAllBatched({ filters }).subscribe({
      next: (items) => {
        this.mergeFilterCuriers((items || []).map(c => ({ id: c.id, name: c.name })));
      },
      error: () => { }
    });
  }

  private mergeFilterCuriers(items: { id: number; name: string }[]): void {
    const map = new Map<number, { id: number; name: string }>();
    this.filterCuriers.forEach(c => map.set(c.id, c));
    items.forEach(c => {
      if (c.id && !map.has(c.id)) {
        map.set(c.id, c);
      }
    });
    this.filterCuriers = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  private enrichPageCustomers(orders: Order[]): void {
    if (!this.authState.isAdminRole() && !this.authState.isAdminMode()) return;
    const missingIds = new Set<number>();
    (orders || []).forEach(o => {
      const cId = o.customerId || (o as any).userId;
      if (cId && !this.customersMap.has(cId) && !this.inFlightCustomerIds.has(cId)) {
        missingIds.add(cId);
      }
    });
    missingIds.forEach(id => {
      this.inFlightCustomerIds.add(id);
      this.customerService.getById(id).subscribe({
        next: (c) => {
          this.inFlightCustomerIds.delete(id);
          if (c) this.customersMap.set(c.id, c);
        },
        error: () => {
          this.inFlightCustomerIds.delete(id);
        }
      });
    });
  }

  loadBranches(): void {
    this.companyService.getAllBranches().subscribe({
      next: (branches) => {
        this.applyBranchesScope(branches || []);
      },
      error: () => { }
    });
  }

  private applyBranchesScope(branches: CompanyBranch[]): void {
    this.branchesLoaded = true;
    if (this.authState.isCompanyAdmin()) {
      const cId = this.authState.userCompanyId();
      this.branches = branches.filter(b => b.companyId === cId);
      this.availableBranches = this.branches;
    } else if (this.authState.isBranchManager()) {
      const bId = this.authState.userBranchId();
      this.branches = branches.filter(b => b.id === bId);
      this.availableBranches = this.branches;
    } else if (this.authState.isSuperAdmin()) {
      this.branches = branches;
      this.availableBranches = branches;
    } else {
      this.branches = branches;
      this.computeCustomerAvailableBranches();
    }
  }

  computeCustomerAvailableBranches(): void {
    if (this.authState.isAdminRole() || this.authState.isAdminMode()) {
      this.availableBranches = this.branches;
      return;
    }
    if (!this.allOrders || this.allOrders.length === 0) {
      this.availableBranches = [];
      return;
    }
    const customerBranchIds = new Set(this.allOrders.map(o => o.companyBranchId).filter(id => !!id));
    this.availableBranches = this.branches.filter(b => customerBranchIds.has(b.id));
  }

  private resolveServerSort(): { sortBy: string; isDescending: boolean } {
    switch (this.orderFilter.sortBy) {
      case 'createdAt_asc':
        return { sortBy: 'CreatedAt', isDescending: false };
      case 'totalPrice_desc':
        return { sortBy: 'TotalPrice', isDescending: true };
      case 'totalPrice_asc':
        return { sortBy: 'TotalPrice', isDescending: false };
      case 'createdAt_desc':
      default:
        return { sortBy: 'CreatedAt', isDescending: true };
    }
  }

  private buildServerBaseFilters(): { filters: Record<string, string>; targetBranchId?: number } {
    const filters: Record<string, string> = {};
    let targetBranchId: number | undefined;

    if (this.authState.isBranchManager()) {
      targetBranchId = this.authState.userBranchId() || this.orderFilter.branchId || 0;
    } else if (this.authState.isCompanyAdmin()) {
      targetBranchId = this.orderFilter.branchId || (this.branches.length === 1 ? this.branches[0].id : undefined);
    } else if (this.orderFilter.branchId) {
      filters['companyBranchId'] = String(this.orderFilter.branchId);
    }

    if (this.orderFilter.curierProfileId) {
      filters['curierProfileId'] = String(this.orderFilter.curierProfileId);
    }

    const search = (this.orderFilter.search || '').trim();
    if (search) {
      const cleanId = search.replace(/^#/, '');
      if (/^\d+$/.test(cleanId)) {
        filters['id'] = cleanId;
      }
    }

    return { filters, targetBranchId };
  }

  private isServerPagedCurrentRequest(): boolean {
    if (this.viewMode !== 'all') return false;
    const f = this.orderFilter;
    if (f.dateFrom || f.dateTo) return false;
    if (f.paymentStatus && f.paymentStatus !== 'all') return false;
    if (f.companyId && !f.branchId) return false;
    const search = (f.search || '').trim();
    if (search && !/^#?\d+$/.test(search)) return false;

    if (this.authState.isCompanyAdmin()) {
      return !!(f.branchId || this.branches.length === 1);
    }
    return this.authState.isSuperAdmin() || this.authState.isBranchManager();
  }

  loadOrders(): void {
    this.isLoading = true;
    this.hasError = false;
    this.errorMessage = '';

    if (this.viewMode === 'my') {
      if (!this.authState.isAuthenticated()) {
        this.isLoading = false;
        this.allOrders = [];
        this.orders = [];
        this.filteredOrders = [];
        this.paginatedOrders = [];
        this.activeOrders = [];
        this.pastOrders = [];
        this.totalItems = 0;
        return;
      }

      if (this.activeTab === 'past' && this.pastFilterStatus === 'delivered' && !this.hasActiveMyFilters) {
        this.serverMyPagedActive = true;
        const { sortBy, isDescending } = this.resolveServerSort();
        forkJoin({
          paged: this.orderService.getMyOrdersPaged(this.currentPage, this.pageSize, {
            sortBy,
            isDescending,
            filters: { status: 'Delivered' }
          }),
          counts: this.orderService.getStatusCountsServer({}, { mode: 'my' })
        }).subscribe({
          next: ({ paged, counts }) => {
            this.statusCounts = counts;
            this.allOrders = paged.items || [];
            this.orders = this.allOrders;
            this.filteredOrders = this.allOrders;
            this.paginatedOrders = this.allOrders;
            this.totalItems = paged.totalCount || 0;
            this.currentPage = paged.pageNumber || this.currentPage;
            this.pageSize = paged.pageSize || this.pageSize;
            this.totalPages = paged.totalPages || Math.ceil(this.totalItems / this.pageSize) || 1;
            this.hasPreviousPage = paged.hasPreviousPage ?? this.currentPage > 1;
            this.hasNextPage = paged.hasNextPage ?? this.currentPage < this.totalPages;
            this.isLoading = false;
            this.seedPaymentsFromOrders(this.allOrders);
            this.focusTargetOrderIfNeeded();
          },
          error: (err) => this.handleMyOrdersError(err)
        });
        return;
      }

      this.serverMyPagedActive = false;
      this.orderService.getMyOrders().subscribe({
        next: (orders) => {
          this.allOrders = orders || [];
          this.orders = this.allOrders;
          this.paginatedOrders = this.allOrders;
          this.filteredOrders = this.allOrders;
          this.totalItems = this.allOrders.length;
          this.totalPages = 1;
          this.hasPreviousPage = false;
          this.hasNextPage = false;

          this.splitOrdersByType(true);

          this.isLoading = false;
          this.statusCounts = this.orderService.computeStatusCounts(this.allOrders);
          this.computeCustomerAvailableBranches();
          this.loadPaymentsForOrders();
          this.focusTargetOrderIfNeeded();
        },
        error: (err) => this.handleMyOrdersError(err)
      });
      return;
    }

    if (this.authState.isCompanyAdmin() && !this.branchesLoaded) {
      this.companyService.getAllBranches().subscribe({
        next: (branches) => {
          this.applyBranchesScope(branches || []);
          this.loadAdminOrdersNow();
        },
        error: () => this.loadAdminOrdersNow()
      });
      return;
    }

    this.loadAdminOrdersNow();
  }

  private handleMyOrdersError(err: any): void {
    console.error('[Orders] Error loading my orders:', err);
    this.isLoading = false;
    this.hasError = true;
    this.allOrders = [];
    this.orders = [];
    this.filteredOrders = [];
    this.paginatedOrders = [];
    this.activeOrders = [];
    this.pastOrders = [];
    this.totalItems = 0;
    this.totalPages = 0;
    this.hasPreviousPage = false;
    this.hasNextPage = false;
    this.statusCounts = { all: 0, pending: 0, confirmed: 0, assigned: 0, shipped: 0, delivered: 0, cancelled: 0, failed: 0 };
    if (err?.status === 403) {
      this.errorMessage = 'Buyurtmalarni ko\'rish uchun ruxsat yo\'q.';
    } else {
      this.errorMessage = 'Buyurtmalarni yuklashda xatolik yuz berdi. Qayta urinib ko\'ring.';
    }
    this.notification.error(this.errorMessage);
  }

  private loadAdminOrdersNow(): void {
    if (this.isServerPagedCurrentRequest()) {
      const { filters: baseFilters, targetBranchId } = this.buildServerBaseFilters();
      const queryFilters: Record<string, string> = { ...baseFilters };
      if (this.orderFilter.status !== null && this.orderFilter.status !== undefined) {
        queryFilters['status'] = OrderStatus[this.orderFilter.status] || String(this.orderFilter.status);
      }

      const { sortBy, isDescending } = this.resolveServerSort();
      const pagedQuery = {
        pageNumber: this.currentPage,
        pageSize: this.pageSize,
        sortBy,
        isDescending,
        filters: queryFilters
      };

      const orders$ = targetBranchId
        ? this.orderService.getOrdersByBranchIdPaged(targetBranchId, pagedQuery)
        : this.orderService.getAllPaged(pagedQuery);

      const scope = targetBranchId
        ? { mode: 'branch' as const, branchId: targetBranchId }
        : { mode: 'all' as const };
      const countKey = JSON.stringify({ scope, baseFilters });
      const counts$ = countKey === this.lastStatusCountKey
        ? of(this.statusCounts)
        : this.orderService.getStatusCountsServer(baseFilters, scope);

      forkJoin({ paged: orders$, counts: counts$ }).subscribe({
        next: ({ paged, counts }) => {
          this.lastStatusCountKey = countKey;
          this.statusCounts = counts;
          const items = paged.items || [];
          this.allOrders = items;
          this.orders = items;
          this.filteredOrders = items;
          this.paginatedOrders = items;
          this.totalItems = paged.totalCount || 0;
          this.currentPage = paged.pageNumber || this.currentPage;
          this.pageSize = paged.pageSize || this.pageSize;
          this.totalPages = paged.totalPages || Math.ceil(this.totalItems / this.pageSize) || 1;
          this.hasPreviousPage = paged.hasPreviousPage ?? this.currentPage > 1;
          this.hasNextPage = paged.hasNextPage ?? this.currentPage < this.totalPages;

          this.isLoading = false;
          this.mergeFilterCuriers(
            items
              .filter(o => o.curierProfileId && o.curier)
              .map(o => ({ id: o.curierProfileId!, name: o.curier!.name }))
          );
          this.seedPaymentsFromOrders(items);
          this.enrichPageCustomers(items);
          this.focusTargetOrderIfNeeded();
        },
        error: (err) => this.handleAdminOrdersError(err)
      });
      return;
    }

    const handleFallbackOrders = (orders: Order[]) => {
      if (this.authState.isSuperAdmin() || this.authState.isBranchManager()) {
        this.allOrders = orders || [];
      } else {
        const branchIds = this.branches.map(b => b.id);
        this.allOrders = (orders || []).filter(o => branchIds.includes(o.companyBranchId));
      }
      this.orders = this.allOrders;
      this.isLoading = false;
      this.statusCounts = this.orderService.computeStatusCounts(this.allOrders);
      this.seedPaymentsFromOrders(this.allOrders);
      this.applyFilters(false);
      this.enrichPageCustomers(this.paginatedOrders);
      if (this.orderFilter.paymentStatus && this.orderFilter.paymentStatus !== 'all') {
        this.loadPaymentsForOrders();
      }
      this.focusTargetOrderIfNeeded();
    };

    if (this.authState.isBranchManager()) {
      const branchId = this.authState.userBranchId() || this.orderFilter.branchId || 0;
      this.orderService.getOrdersByBranchId(branchId).subscribe({
        next: handleFallbackOrders,
        error: (err) => this.handleAdminOrdersError(err)
      });
    } else if (this.orderFilter.dateFrom && this.orderFilter.dateTo) {
      this.orderService.fetchAllByDateRange(this.orderFilter.dateFrom, this.orderFilter.dateTo).subscribe({
        next: handleFallbackOrders,
        error: (err) => this.handleAdminOrdersError(err)
      });
    } else {
      this.orderService.getAll().subscribe({
        next: handleFallbackOrders,
        error: (err) => this.handleAdminOrdersError(err)
      });
    }
  }

  private handleAdminOrdersError(err: any): void {
    console.error('[Orders] Error loading admin orders:', err);
    this.isLoading = false;
    this.hasError = true;
    this.allOrders = [];
    this.orders = [];
    this.filteredOrders = [];
    this.paginatedOrders = [];
    this.totalItems = 0;
    this.totalPages = 1;
    this.hasPreviousPage = false;
    this.hasNextPage = false;
    this.errorMessage = err?.status === 403 ? 'Ruxsat yo\'q.' : 'Buyurtmalarni yuklashda xatolik yuz berdi.';
  }

  private seedPaymentsFromOrders(orders: Order[]): void {
    (orders || []).forEach(o => {
      if (o.payment) {
        this.orderPayments.set(o.id, this.paymentService.normalizePayment(o.payment));
      }
    });
  }

  // --- Filtering & Pagination methods ---
  applyFilters(syncUrl = true): void {
    if (syncUrl) {
      this.highlightedOrderId = null;
    }

    if (this.viewMode === 'my') {
      this.splitOrdersByType(false);
      if (syncUrl) {
        this.syncUrlWithFilters();
      }
      return;
    }

    if (this.isServerPagedCurrentRequest() && syncUrl) {
      this.syncUrlWithFilters();
      this.loadOrders();
      return;
    }

    this.mergeFilterCuriers(
      this.allOrders
        .filter(o => o.curierProfileId && o.curier)
        .map(o => ({ id: o.curierProfileId!, name: o.curier!.name }))
    );

    let targetOrders = [...this.allOrders];
    if (this.orderFilter.companyId && this.authState.isSuperAdmin()) {
      const companyBranchIds = new Set(
        this.branches.filter(b => b.companyId === this.orderFilter.companyId).map(b => b.id)
      );
      targetOrders = targetOrders.filter(o => companyBranchIds.has(o.companyBranchId));
    }

    const filterCopy = {
      ...this.orderFilter,
      pageSize: this.pageSize,
      pageNumber: this.currentPage
    };
    const pagedResult = this.orderService.filterOrders(targetOrders, filterCopy, this.orderPayments);

    this.filteredOrders = pagedResult.items;
    this.totalItems = pagedResult.totalCount;
    this.totalPages = pagedResult.totalPages || 1;
    this.currentPage = Math.min(pagedResult.pageNumber, this.totalPages);
    this.hasPreviousPage = this.currentPage > 1;
    this.hasNextPage = this.currentPage < this.totalPages;
    this.paginatedOrders = pagedResult.items;
    this.enrichPageCustomers(this.paginatedOrders);

    if (syncUrl) {
      this.syncUrlWithFilters();
    }
  }

  onStatusChipSelected(status: OrderStatus | null): void {
    this.orderFilter.status = status;
    this.currentPage = 1;
    this.syncUrlWithFilters();
    if (this.viewMode === 'all' && this.isServerPagedCurrentRequest()) {
      this.loadOrders();
    } else {
      this.applyFilters(false);
    }
  }

  onFilterChanged(updatedFilter: OrderFilter): void {
    this.orderFilter = { ...updatedFilter, pageSize: this.pageSize };
    this.currentPage = 1;
    this.syncUrlWithFilters();
    if (this.viewMode === 'all') {
      this.loadOrders();
    } else if (this.serverMyPagedActive) {
      this.serverMyPagedActive = false;
      this.loadOrders();
    } else {
      this.applyFilters(false);
    }
  }

  onFilterReset(): void {
    this.closeOverrideMenu();
    this.pageSize = 10;
    this.currentPage = 1;
    this.lastStatusCountKey = '';
    this.orderFilter = {
      status: null,
      search: null,
      branchId: this.authState.isBranchManager() ? this.authState.userBranchId() : null,
      companyId: null,
      curierProfileId: null,
      dateFrom: null,
      dateTo: null,
      paymentStatus: 'all',
      sortBy: 'createdAt_desc',
      pageNumber: 1,
      pageSize: 10
    };
    this.syncUrlWithFilters();
    this.loadOrders();
  }

  // Server-side pagination metodlari
  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage || this.isLoading) return;
    this.currentPage = page;
    this.syncUrlWithFilters();
    if (this.isServerPagedCurrentRequest() || this.serverMyPagedActive) {
      this.loadOrders();
    } else {
      this.applyFilters(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  nextPage(): void {
    if (this.hasNextPage) {
      this.goToPage(this.currentPage + 1);
    }
  }

  prevPage(): void {
    if (this.hasPreviousPage) {
      this.goToPage(this.currentPage - 1);
    }
  }

  onPageSizeChange(newSize: number): void {
    this.pageSize = Math.min(Number(newSize) || 10, 50);
    this.orderFilter.pageSize = this.pageSize;
    this.currentPage = 1;
    this.syncUrlWithFilters();
    if (this.isServerPagedCurrentRequest() || this.serverMyPagedActive) {
      this.loadOrders();
    } else {
      this.applyFilters(false);
    }
  }

  get visiblePages(): number[] {
    return getVisiblePages(this.currentPage, this.totalPages);
  }

  goToProducts(): void {
    this.router.navigate(['/']);
  }

  loadPaymentsForOrders(): void {
    if (!this.orders || this.orders.length === 0) return;
    this.seedPaymentsFromOrders(this.orders);

    if (this.authState.isAdminRole() && this.viewMode === 'all') {
      if (this.orderFilter.paymentStatus && this.orderFilter.paymentStatus !== 'all') {
        const branchId = this.orderFilter.branchId || undefined;
        this.paymentService.getAllPayments(undefined, branchId).subscribe({
          next: (payments) => {
            (payments || []).forEach(p => {
              this.orderPayments.set(p.orderId, p);
            });
            this.applyFilters(false);
          },
          error: (err) => {
            console.error('[Orders] Error loading payments:', err);
          }
        });
      }
    } else {
      const missingPayments = this.orders.filter(o => !o.payment);
      if (missingPayments.length === 0) return;
      this.paymentService.getPaymentsByUserId(1, 50).subscribe({
        next: (paged) => {
          (paged?.items || []).forEach(p => {
            this.orderPayments.set(p.orderId, p);
          });
          if (this.orderFilter.paymentStatus && this.orderFilter.paymentStatus !== 'all') {
            this.splitOrdersByType(false);
          }
        },
        error: () => { }
      });
    }
  }

  getPayment(orderId: number): Payment | undefined {
    return this.orderPayments.get(orderId);
  }

  isPaymentPending(payment?: Payment | null): boolean {
    if (!payment) return false;
    return parsePaymentStatus(payment.status) === PaymentStatus.Pending;
  }

  isPaymentCompleted(payment?: Payment | null): boolean {
    if (!payment) return false;
    return parsePaymentStatus(payment.status) === PaymentStatus.Completed;
  }

  isPaymentFailed(payment?: Payment | null): boolean {
    if (!payment) return false;
    return parsePaymentStatus(payment.status) === PaymentStatus.Failed;
  }

  isOrderPending(order?: Order | null): boolean {
    if (!order) return false;
    return parseOrderStatus(order.status) === OrderStatus.Pending;
  }

  getPaymentBadge(status: any): { label: string; color: string; bg: string } {
    return PaymentStatusLabels[status] || PaymentStatusLabels[parsePaymentStatus(status)] || { label: 'Noma\'lum', color: '#6b7280', bg: '#f3f4f6' };
  }

  getOrderPaymentBadge(order: Order): { label: string; color: string; bg: string } {
    const payment = this.getPayment(order.id);
    if (payment) {
      return this.getPaymentBadge(payment.status);
    }
    const status = parseOrderStatus(order.status);
    if (status === OrderStatus.Cancelled || status === OrderStatus.DeliveryFailed) {
      return { label: 'Bekor qilingan', color: '#4b5563', bg: '#e5e7eb' };
    }
    return { label: 'To‘lov qilinmagan', color: '#b45309', bg: '#fef3c7' };
  }

  canCustomerPay(order: Order): boolean {
    // Agar login qilgan user admin, branch manager yoki company admin bo'lsa yoki viewMode 'all' bo'lsa, to'lov tugmasi CHIQMAYDI
    if (this.authState.isAdminRole() || this.authState.isAdminMode() || this.viewMode === 'all') {
      return false;
    }
    // Jo'natildi (Shipped), Yetkazildi (Delivered), Bekor qilindi (Cancelled), DeliveryFailed yoki Tasdiqlangan (Confirmed) holatida to'lov qilish tugmasi ko'rinmaydi
    if (
      order.status === OrderStatus.Shipped ||
      order.status === OrderStatus.Delivered ||
      order.status === OrderStatus.Cancelled ||
      order.status === OrderStatus.DeliveryFailed ||
      order.status === OrderStatus.Confirmed
    ) {
      return false;
    }
    const payment = this.getPayment(order.id);
    if (payment?.paymentMethod === 'Cash' && payment.status === PaymentStatus.Pending) {
      return false;
    }
    return !payment || payment.status === PaymentStatus.Failed || payment.status === PaymentStatus.Pending;
  }

  canAdminReviewPayment(order: Order): boolean {
    if (!this.isStaffOrderView()) return false;
    // Jo'natildi / Yetkazildi / Bekor / Yetkazilmadi holatlarida faqat ko'rish rejimi
    if (!this.isBeforeShipped(order.status)) return false;
    const payment = this.getPayment(order.id);
    // Naqd (Cash) to'lovlarni kuryer yig'adi, admin chek tasdiqlash/rad etish tugmalari yashiriladi
    // Olib ketishda esa pulni filial xodimi oladi, shuning uchun u tasdiqlay oladi
    if (payment && payment.paymentMethod === 'Cash' && !this.isPaidAtBranch(order)) return false;
    return true;
  }

  /** Olib ketish buyurtmasi: to'lov filialda qabul qilinadi */
  isPaidAtBranch(order: Order | null): boolean {
    return !!order && isPaidAtBranch(this.getPayment(order.id), order);
  }

  getAdminPaymentBtnLabel(order: Order): string {
    const payment = this.getPayment(order.id);
    if (!payment) {
      return this.isOrderPending(order) ? '💵 To‘lovni qabul qilish' : '🔎 To‘lovni ko‘rish';
    }
    const pStatus = parsePaymentStatus(payment.status);
    if (pStatus === PaymentStatus.Pending) {
      return this.isPaidAtBranch(order) ? '💵 To‘lovni qabul qilish' : '⏳ To‘lovni tekshirish';
    }
    if (pStatus === PaymentStatus.Completed) {
      return '✅ To‘lov tasdiqlangan';
    }
    if (pStatus === PaymentStatus.Failed) {
      return '⚠️ To‘lov rad etilgan';
    }
    return '💳 To‘lov ma’lumotlari';
  }

  getAdminPaymentBtnClass(order: Order): string {
    const payment = this.getPayment(order.id);
    if (!payment) {
      return 'btn-success';
    }
    const pStatus = parsePaymentStatus(payment.status);
    if (pStatus === PaymentStatus.Pending) {
      return 'btn-warning';
    }
    if (pStatus === PaymentStatus.Completed) {
      return 'btn-secondary';
    }
    if (pStatus === PaymentStatus.Failed) {
      return 'btn-danger';
    }
    return 'btn-secondary';
  }

  getCustomerFullName(order?: Order | null): string {
    if (!order) return '—';
    const id = order.customerId || (order as any).userId;
    if (!id) return 'Nomaʼlum mijoz';

    const customer = this.customersMap.get(id);
    if (customer && customer.name) {
      return `${customer.name} (ID: #${id})`;
    }
    return `Mijoz #${id}`;
  }

  getCustomerDisplayName(order?: Order | null): string {
    if (!order) return '—';
    const id = order.customerId || (order as any).userId;
    if (!id) return 'Nomaʼlum mijoz';

    const customer = this.customersMap.get(id);
    if (customer && customer.name) {
      return `${customer.name} (#${id})`;
    }
    return `Mijoz #${id}`;
  }

  getCustomerPhone(order?: Order | null): string | null {
    if (!order) return null;
    const id = order.customerId || (order as any).userId;
    if (!id) return null;

    const customer = this.customersMap.get(id);
    return customer?.phoneNumber || null;
  }

  formatPaymentDate(dateStr?: string | null, fallbackDateStr?: string | null): string {
    const target = dateStr || fallbackDateStr;
    if (!target) return '—';

    const d = new Date(target);
    // Agar sana noto'g'ri bo'lsa yoki yil <= 1 bo'lsa (0001-01-01 default qiymat)
    if (isNaN(d.getTime()) || d.getFullYear() <= 1) {
      if (fallbackDateStr) {
        const fb = new Date(fallbackDateStr);
        if (!isNaN(fb.getTime()) && fb.getFullYear() > 1) {
          return this.formatDisplayDate(fb);
        }
      }
      return 'Yaqinda yuborilgan';
    }

    return this.formatDisplayDate(d);
  }

  formatDisplayDate(d: Date | string): string {
    try {
      const dateObj = typeof d === 'string' ? new Date(d) : d;
      return dateObj.toLocaleString('uz-UZ', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return String(d);
    }
  }

  // --- Customer Pay Modal Actions ---
  openPayModal(order: Order): void {
    this.currentOrderForPay = order;
    this.customerPaymentMethod = 'CardTransfer';
    const existingPayment = this.getPayment(order.id);
    this.currentOrderExistingChekUrl = existingPayment?.chekUrl || null;
    this.selectedFilePreview = existingPayment?.chekUrl
      ? this.paymentService.getFullImageUrl(existingPayment.chekUrl)
      : null;
    this.payTransactionNote = existingPayment?.transactionNote || '';
    this.selectedReceiptFile = null;
    this.showPayModal = true;
  }

  closePayModal(): void {
    this.showPayModal = false;
    this.currentOrderForPay = null;
    this.customerPaymentMethod = 'CardTransfer';
    this.selectedReceiptFile = null;
    this.selectedFilePreview = null;
    this.currentOrderExistingChekUrl = null;
    this.payTransactionNote = '';
    this.isSubmittingPay = false;
  }

  copyCardNumber(num: string): void {
    navigator.clipboard.writeText(num);
    this.notification.success('Karta raqami nusxalandi: ' + num);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.handleReceiptFile(file);
    }
  }

  removeSelectedFile(event: Event): void {
    event.stopPropagation();
    this.selectedReceiptFile = null;
    this.selectedFilePreview = null;
    this.currentOrderExistingChekUrl = null;
  }

  private handleReceiptFile(file: File): void {
    if (file.size > 5 * 1024 * 1024) {
      this.notification.error('Fayl hajmi 5MB dan oshmasligi kerak!');
      return;
    }
    this.selectedReceiptFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.selectedFilePreview = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  onFileSelected(event: any): void {
    const file = event?.target?.files?.[0];
    if (file) {
      this.handleReceiptFile(file);
    }
  }

  submitPaymentReceipt(): void {
    if (!this.currentOrderForPay) return;

    this.isSubmittingPay = true;
    const order = this.currentOrderForPay;

    if (this.customerPaymentMethod === 'Cash') {
      this.executeCreatePayment(order, undefined);
      return;
    }

    if (this.selectedReceiptFile) {
      this.paymentService.uploadReceipt(this.selectedReceiptFile).subscribe({
        next: (chekUrl) => {
          this.executeCreatePayment(order, chekUrl);
        },
        error: (err) => {
          this.isSubmittingPay = false;
          this.notification.error(err?.error?.message || err?.message || 'Chek rasmini yuklashda xatolik yuz berdi.');
        }
      });
    } else if (this.currentOrderExistingChekUrl) {
      this.executeCreatePayment(order, this.currentOrderExistingChekUrl);
    } else {
      this.isSubmittingPay = false;
      this.notification.error('Iltimos, to‘lov cheki rasmini yuklang!');
    }
  }

  private executeCreatePayment(order: Order, chekUrl?: string): void {
    this.paymentService.createPayment({
      orderId: order.id,
      paymentMethod: this.customerPaymentMethod,
      ...(chekUrl ? { chekUrl } : {}),
      ...(this.payTransactionNote?.trim() ? { transactionNote: this.payTransactionNote.trim() } : {})
    }).subscribe({
      next: (payment) => {
        this.isSubmittingPay = false;
        this.orderPayments.set(order.id, payment);
        this.notification.success(
          this.customerPaymentMethod === 'Cash'
            ? 'Naqd to‘lov tanlandi! Buyurtma yetkazilganda pulni kuryerga topshirasiz.'
            : 'To‘lov cheki muvaffaqiyatli yuborildi! Admin tasdiqlashi kutilmoqda.'
        );
        this.closePayModal();
      },
      error: (err) => {
        this.isSubmittingPay = false;
        this.notification.error(err?.error?.message || err?.message || 'To‘lovni yuborishda xatolik yuz berdi.');
      }
    });
  }

  // --- Admin Review Actions ---
  openAdminPaymentModal(order: Order): void {
    this.adminReviewOrder = order;
    this.adminReviewPayment = this.getPayment(order.id) || null;
    this.adminRejectReason = '';
    this.adminPaymentNote = '';
    this.adminPaymentMethod = 'Cash';
    this.showRejectReasonInput = false;
    this.rejectReasonHasError = false;
    this.showAdminPaymentModal = true;

    if (!this.adminReviewPayment) {
      this.paymentService.getPaymentByOrderId(order.id).subscribe({
        next: (p) => {
          if (p) {
            this.adminReviewPayment = p;
            this.orderPayments.set(order.id, p);
          }
        }
      });
    }

    const cId = order.customerId || (order as any).userId;
    if (cId && !this.customersMap.has(cId)) {
      this.customerService.getById(cId).subscribe({
        next: (cust) => {
          if (cust) this.customersMap.set(cust.id, cust);
        },
        error: () => { }
      });
    }
  }

  closeAdminPaymentModal(): void {
    this.showAdminPaymentModal = false;
    this.adminReviewOrder = null;
    this.adminReviewPayment = null;
    this.showRejectReasonInput = false;
    this.rejectReasonHasError = false;
    this.adminRejectReason = '';
    this.adminPaymentNote = '';
    this.isAdminProcessingPayment = false;
  }

  startRejectMode(): void {
    this.showRejectReasonInput = true;
    this.rejectReasonHasError = false;
    setTimeout(() => {
      const el = document.getElementById('adminRejectReasonInput');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 100);
  }

  cancelRejectMode(): void {
    this.showRejectReasonInput = false;
    this.rejectReasonHasError = false;
  }

  confirmApprovePayment(): void {
    if (!this.adminReviewPayment || this.isAdminProcessingPayment) return;
    const orderId = this.adminReviewPayment.orderId || this.adminReviewOrder?.id;
    if (orderId && this.actionInProgress.has(orderId)) return;

    this.isAdminProcessingPayment = true;
    if (orderId) this.actionInProgress.add(orderId);
    const paymentId = this.adminReviewPayment.id;
    const adminId = this.authState.currentUser()?.userId || this.authState.currentCustomerId() || 1;

    this.paymentService.confirmPayment(paymentId, adminId).subscribe({
      next: (updatedPayment) => {
        this.isAdminProcessingPayment = false;
        this.orderPayments.set(updatedPayment.orderId, updatedPayment);
        this.notification.success('To‘lov muvaffaqiyatli tasdiqlandi! Buyurtma holati yangilandi.');
        this.closeAdminPaymentModal();
        const targetId = orderId || updatedPayment.orderId;
        this.reloadOrder(targetId, () => this.actionInProgress.delete(targetId));
      },
      error: (err) => {
        this.isAdminProcessingPayment = false;
        if (orderId) this.actionInProgress.delete(orderId);
        this.notification.error(this.extractErrorMessage(err, 'To‘lovni tasdiqlashda xatolik yuz berdi.'));
      }
    });
  }

  confirmRejectPayment(): void {
    if (!this.adminReviewPayment || this.isAdminProcessingPayment) return;
    const orderId = this.adminReviewPayment.orderId || this.adminReviewOrder?.id;
    if (orderId && this.actionInProgress.has(orderId)) return;

    if (!this.adminRejectReason || !this.adminRejectReason.trim()) {
      this.rejectReasonHasError = true;
      this.notification.error('Iltimos, rad etish sababini kiriting!');
      const el = document.getElementById('adminRejectReasonInput');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
      return;
    }

    this.rejectReasonHasError = false;
    this.isAdminProcessingPayment = true;
    if (orderId) this.actionInProgress.add(orderId);
    const paymentId = this.adminReviewPayment.id;
    const adminId = this.authState.currentUser()?.userId || this.authState.currentCustomerId() || 1;

    this.paymentService.rejectPayment({
      paymentId: paymentId,
      reason: this.adminRejectReason.trim()
    }, adminId).subscribe({
      next: (updatedPayment) => {
        this.isAdminProcessingPayment = false;
        this.orderPayments.set(updatedPayment.orderId, updatedPayment);
        this.notification.warning('To‘lov rad etildi.');
        this.closeAdminPaymentModal();
        const targetId = orderId || updatedPayment.orderId;
        this.reloadOrder(targetId, () => this.actionInProgress.delete(targetId));
      },
      error: (err) => {
        this.isAdminProcessingPayment = false;
        if (orderId) this.actionInProgress.delete(orderId);
        this.notification.error(this.extractErrorMessage(err, 'To‘lovni rad etishda xatolik yuz berdi.'));
      }
    });
  }

  confirmCashOrDirectPayment(): void {
    if (!this.adminReviewOrder || this.isAdminProcessingPayment) return;
    const order = this.adminReviewOrder;
    if (this.actionInProgress.has(order.id)) return;

    this.isAdminProcessingPayment = true;
    this.actionInProgress.add(order.id);
    const adminId = this.authState.currentUser()?.userId || this.authState.currentCustomerId() || 1;

    this.paymentService.createPayment({
      orderId: order.id,
      paymentMethod: this.adminPaymentMethod,
      transactionNote: this.adminPaymentNote || (this.adminPaymentMethod === 'Cash' ? 'Filialda naqd pul to‘landi' : 'Filialda terminal orqali to‘landi')
    }).subscribe({
      next: (createdPayment) => {
        this.paymentService.confirmPayment(createdPayment.id, adminId).subscribe({
          next: (confirmedPayment) => {
            this.isAdminProcessingPayment = false;
            this.orderPayments.set(order.id, confirmedPayment);
            this.notification.success(`Buyurtma #${order.id} uchun to‘lov qabul qilindi va tasdiqlandi!`);
            this.closeAdminPaymentModal();
            this.reloadOrder(order.id, () => this.actionInProgress.delete(order.id));
          },
          error: (err) => {
            this.isAdminProcessingPayment = false;
            this.actionInProgress.delete(order.id);
            this.notification.error(this.extractErrorMessage(err, 'To‘lovni tasdiqlashda xatolik yuz berdi.'));
          }
        });
      },
      error: (err) => {
        this.isAdminProcessingPayment = false;
        this.actionInProgress.delete(order.id);
        this.notification.error(this.extractErrorMessage(err, 'To‘lov yaratishda xatolik yuz berdi.'));
      }
    });
  }

  // --- Viewer Modal Actions ---
  openViewReceiptModal(order: Order): void {
    const payment = this.getPayment(order.id);
    if (!payment?.chekUrl) return;
    this.viewingReceiptUrl = this.paymentService.getFullImageUrl(payment.chekUrl);
    this.showReceiptViewerModal = true;
  }

  closeReceiptViewerModal(): void {
    this.showReceiptViewerModal = false;
    this.viewingReceiptUrl = '';
  }

  isPdfUrl(url?: string | null): boolean {
    if (!url) return false;
    return /\.pdf(\?.*)?$/i.test(url.trim());
  }

  canCancel(status: OrderStatus | number): boolean {
    const s = parseOrderStatus(status);
    return s === OrderStatus.Pending || s === OrderStatus.Confirmed || s === OrderStatus.AssignedToCourier;
  }

  isStaffOrderView(): boolean {
    return (this.authState.isAdminRole() || this.authState.isAdminMode()) && this.viewMode === 'all';
  }

  isBeforeShipped(status: any): boolean {
    const s = parseOrderStatus(status);
    return s === OrderStatus.Pending || s === OrderStatus.Confirmed || s === OrderStatus.AssignedToCourier;
  }

  canStaffCancel(order: Order): boolean {
    if (!this.isStaffOrderView()) return false;
    return this.isBeforeShipped(order.status);
  }

  canAssignCurier(order: Order): boolean {
    // Olib ketishda kuryer kerak emas: mijoz o'zi filialga keladi
    if (!this.isStaffOrderView() || order.curierProfileId || isPickupOrder(order)) return false;
    const s = parseOrderStatus(order.status);
    return s === OrderStatus.Pending || s === OrderStatus.Confirmed;
  }

  /** Olib ketish: to'lov olingach, xodim tovarni mijozga topshirib buyurtmani yakunlaydi */
  canHandOver(order: Order): boolean {
    return this.isStaffOrderView()
      && isPickupOrder(order)
      && !this.isOrderFinal(order.status)
      && this.isPaymentCompleted(this.getPayment(order.id));
  }

  async handOverOrder(order: Order): Promise<void> {
    if (this.actionInProgress.has(order.id)) return;
    this.actionInProgress.add(order.id);

    const confirmed = await this.telegramService.showConfirm(
      `#${order.id} buyurtma mijozga topshirildimi? Shundan keyin buyurtma yakunlanadi.`
    );
    if (!confirmed) {
      this.actionInProgress.delete(order.id);
      return;
    }

    this.orderService.updateStatus(order.id, OrderStatus.Delivered).subscribe({
      next: () => {
        this.notification.success(`#${order.id} buyurtma mijozga topshirildi`);
        this.reloadOrder(order.id, () => this.actionInProgress.delete(order.id));
      },
      error: (err) => {
        this.actionInProgress.delete(order.id);
        this.notification.error(this.extractErrorMessage(err, 'Buyurtmani yakunlashda xatolik yuz berdi'));
      }
    });
  }

  canReassignCurier(order: Order): boolean {
    if (!this.isStaffOrderView() || !order.curierProfileId) return false;
    return this.isBeforeShipped(order.status);
  }

  canUnassignCurier(order: Order): boolean {
    if (!this.isStaffOrderView() || !order.curierProfileId) return false;
    return this.isBeforeShipped(order.status);
  }

  openAssignCurierModal(order: Order): void {
    if (this.actionInProgress.has(order.id)) return;
    this.orderForAssignCurier = order;
    this.selectedCurierId = 0;
    this.showAssignCurierModal = true;
    this.isLoadingCuriers = true;
    this.curierService.fetchAllBatched({ filters: { IsActive: 'true', IsOnline: 'true' } }).subscribe({
      next: (items) => {
        this.availableCuriers = (items || []).filter(c => c.isActive && c.isOnline);
        this.isLoadingCuriers = false;
      },
      error: () => {
        this.availableCuriers = [];
        this.isLoadingCuriers = false;
      }
    });
  }

  closeAssignCurierModal(): void {
    this.showAssignCurierModal = false;
    this.orderForAssignCurier = null;
    this.selectedCurierId = 0;
    this.isAssigningCurier = false;
  }

  confirmAssignCurier(): void {
    if (!this.orderForAssignCurier || !this.selectedCurierId || this.isAssigningCurier) return;
    const orderId = this.orderForAssignCurier.id;
    if (this.actionInProgress.has(orderId)) return;

    const newCurierId = Number(this.selectedCurierId);
    if (this.orderForAssignCurier.curierProfileId === newCurierId) {
      this.notification.warning('Bu kuryer allaqachon ushbu buyurtmaga biriktirilgan.');
      return;
    }

    const wasReassign = !!this.orderForAssignCurier.curierProfileId;
    this.isAssigningCurier = true;
    this.actionInProgress.add(orderId);

    this.orderService.assignCurier({
      orderId,
      curierProfileId: newCurierId
    }).subscribe({
      next: () => {
        this.notification.success(wasReassign ? 'Kuryer muvaffaqiyatli almashtirildi' : 'Kuryer buyurtmaga biriktirildi');
        this.closeAssignCurierModal();
        this.reloadOrder(orderId, () => this.actionInProgress.delete(orderId));
      },
      error: (err) => {
        this.actionInProgress.delete(orderId);
        this.isAssigningCurier = false;
        this.notification.error(this.extractErrorMessage(err, 'Kuryer biriktirishda xatolik'));
      }
    });
  }

  unassignCurierFromOrder(order: Order): void {
    if (this.actionInProgress.has(order.id)) return;
    this.actionInProgress.add(order.id);
    this.orderService.unassignCurier(order.id).subscribe({
      next: () => {
        this.notification.info('Kuryer buyurtmadan olib tashlandi');
        this.reloadOrder(order.id, () => this.actionInProgress.delete(order.id));
      },
      error: (err) => {
        this.actionInProgress.delete(order.id);
        this.notification.error(this.extractErrorMessage(err, 'Kuryerni olib tashlashda xatolik yuz berdi'));
      }
    });
  }

  getCurierVehicleLabel(type: number): string {
    return TransportTypeLabels[type] || 'Transport';
  }

  getCurierVehicleIcon(type: number): string {
    return TransportTypeIcons[type] || '🛵';
  }

  onCurierAvatarError(curierId: number): void {
    this.failedCurierAvatarIds.add(curierId);
  }

  openCurierInfoModal(order: Order): void {
    if (!order?.curier) return;
    this.curierInfoOrder = order;
    this.showCurierInfoModal = true;
  }

  closeCurierInfoModal(): void {
    this.showCurierInfoModal = false;
    this.curierInfoOrder = null;
  }

  openTrackFromCurierModal(): void {
    const order = this.curierInfoOrder;
    this.closeCurierInfoModal();
    if (order) {
      this.openTrackCurierModal(order);
    }
  }

  hasValidCurierPhoto(url?: string | null): boolean {
    if (!url || !url.trim()) return false;
    const lower = url.trim().toLowerCase();
    return !(
      lower.includes('share.google') ||
      lower.includes('pinterest.com/pin/') ||
      lower.includes('google.com/search') ||
      lower.includes('google.com/url')
    );
  }

  getCurierInitials(name?: string | null): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (parts[0]?.slice(0, 2) || 'K').toUpperCase();
  }

  canTrackCurier(order: Order): boolean {
    const isAdmin = this.authState.isAdminRole() || this.authState.isAdminMode();
    if (!isAdmin || !order.curierProfileId) return false;
    return !this.isOrderFinal(order.status) && order.status !== OrderStatus.DeliveryFailed;
  }

  hasDeliveryCoords(order?: Order | null): boolean {
    return !!this.getOrderDeliveryCoords(order);
  }

  get hasAnyTrackMapPoint(): boolean {
    if (!this.trackingOrder) return false;
    return !!(
      this.getCurierCoords(this.trackedCurier) ||
      this.getOrderBranchCoords(this.trackingOrder) ||
      this.getOrderDeliveryCoords(this.trackingOrder)
    );
  }

  private isValidCoord(lat?: number | null, lng?: number | null): boolean {
    if (lat == null || lng == null) return false;
    const nLat = Number(lat);
    const nLng = Number(lng);
    return !isNaN(nLat) && !isNaN(nLng) && !(nLat === 0 && nLng === 0);
  }

  private getCurierCoords(c?: CurierResponseDto | null): MapLocation | null {
    if (!c || !this.isValidCoord(c.latitude, c.longitude)) return null;
    return { latitude: Number(c.latitude), longitude: Number(c.longitude) };
  }

  private getOrderBranchCoords(order?: Order | null): MapLocation | null {
    if (!order?.companyBranchId) return null;
    const branch = this.branches.find(b => b.id === order.companyBranchId);
    if (!branch || branch.latitude == null || branch.longitude == null) return null;
    const lat = Number(branch.latitude);
    const lng = Number(branch.longitude);
    return this.isValidCoord(lat, lng) ? { latitude: lat, longitude: lng, address: branch.address } : null;
  }

  private getOrderDeliveryCoords(order?: Order | null): MapLocation | null {
    if (!order || !this.isValidCoord(order.deliveryLatitude, order.deliveryLongitude)) return null;
    return {
      latitude: Number(order.deliveryLatitude),
      longitude: Number(order.deliveryLongitude),
      address: order.deliveryAddress
    };
  }

  private createTrackBadgeIcon(emoji: string, bg: string): L.DivIcon {
    return L.divIcon({
      html: `<div style="width:36px;height:36px;border-radius:50%;background:${bg};color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);">${emoji}</div>`,
      className: 'track-custom-pin',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -20]
    });
  }

  getTrackGoogleMapsUrl(): string | null {
    const curierLoc = this.getCurierCoords(this.trackedCurier);
    const branchLoc = this.getOrderBranchCoords(this.trackingOrder);
    const deliveryLoc = this.getOrderDeliveryCoords(this.trackingOrder);
    const origin = curierLoc || branchLoc;
    const dest = deliveryLoc || branchLoc;

    if (origin && dest && (origin.latitude !== dest.latitude || origin.longitude !== dest.longitude)) {
      return `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${dest.latitude},${dest.longitude}`;
    }
    const single = curierLoc || deliveryLoc || branchLoc;
    return single ? `https://www.google.com/maps?q=${single.latitude},${single.longitude}` : null;
  }

  openTrackCurierModal(order: Order): void {
    this.stopTrackTimer();
    this.destroyTrackCurierMap();
    this.trackSessionId++;
    this.trackingOrder = order;
    this.trackedCurier = null;
    this.trackEstimate = null;
    this.trackLegLabel = '';
    this.trackLastUpdated = null;
    this.showTrackCurierModal = true;
    if (this.hasAnyTrackMapPoint) {
      setTimeout(() => this.renderOrUpdateTrackMap(), 50);
    }
    this.refreshTrackedCurier();
    this.trackTimer = setInterval(() => this.refreshTrackedCurier(), 10000);
  }

  refreshTrackedCurier(): void {
    const order = this.trackingOrder;
    const curierId = order?.curierProfileId;
    if (!curierId || !order) return;
    const sessionId = this.trackSessionId;
    this.isLoadingTrack = true;
    this.curierService.getById(curierId).subscribe({
      next: (c) => {
        if (sessionId !== this.trackSessionId) return;
        this.trackedCurier = c;
        this.trackLastUpdated = new Date();
        this.isLoadingTrack = false;
        if (this.hasAnyTrackMapPoint) {
          setTimeout(() => this.renderOrUpdateTrackMap(), 50);
        }
      },
      error: () => {
        if (sessionId !== this.trackSessionId) return;
        this.isLoadingTrack = false;
        if (this.hasAnyTrackMapPoint) {
          setTimeout(() => this.renderOrUpdateTrackMap(), 50);
        }
      }
    });
  }

  private renderOrUpdateTrackMap(): void {
    const order = this.trackingOrder;
    const el = document.getElementById('order-curier-track-map');
    if (!el || !order) return;

    const c = this.trackedCurier;
    const curierLoc = this.getCurierCoords(c);
    const branchLoc = this.getOrderBranchCoords(order);
    const deliveryLoc = this.getOrderDeliveryCoords(order);

    const allPoints: MapLocation[] = [branchLoc, curierLoc, deliveryLoc].filter((p): p is MapLocation => !!p);
    if (allPoints.length === 0) return;

    const first = curierLoc || deliveryLoc || branchLoc!;
    if (!this.trackMap) {
      this.trackMap = L.map(el).setView([first.latitude, first.longitude], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      }).addTo(this.trackMap);
      this.trackMap.invalidateSize();
    }

    // 1. Filial markeri
    if (branchLoc && !this.trackBranchMarker) {
      const branch = this.branches.find(b => b.id === order.companyBranchId);
      const bName = this.mapService.escapeHtml(branch?.name || 'Filial');
      const bAddr = branch?.address ? `<br><small>${this.mapService.escapeHtml(branch.address)}</small>` : '';
      this.trackBranchMarker = L.marker([branchLoc.latitude, branchLoc.longitude], {
        icon: this.createTrackBadgeIcon('🏢', '#4f46e5')
      })
        .addTo(this.trackMap)
        .bindPopup(`🏢 <strong>${bName}</strong>${bAddr}`);
    }

    // 2. Yetkazish manzili markeri
    if (deliveryLoc && !this.trackDeliveryMarker) {
      const dAddr = order.deliveryAddress ? `<br><small>${this.mapService.escapeHtml(order.deliveryAddress)}</small>` : '';
      this.trackDeliveryMarker = L.marker([deliveryLoc.latitude, deliveryLoc.longitude], {
        icon: this.createTrackBadgeIcon('🏠', '#ef4444')
      })
        .addTo(this.trackMap)
        .bindPopup(`🏠 <strong>Yetkazish manzili</strong>${dAddr}`);
    }

    // 3. Kuryer markeri (jonli yangilanadi)
    if (curierLoc && c) {
      const curierBg = c.isOnline ? '#16a34a' : '#64748b';
      const curierEmoji = this.getCurierVehicleIcon(c.vehicleType);
      const safeCName = this.mapService.escapeHtml(c.name || 'Kuryer');
      const safeCPhone = this.mapService.escapeHtml(c.phoneNumber || '');
      const popupHtml = `${curierEmoji} <strong>${safeCName}</strong><br>${safeCPhone}<br><small>${c.isOnline ? '🟢 Online' : '⚫ Offline'}</small>`;
      if (!this.trackCurierMarker) {
        this.trackCurierMarker = L.marker([curierLoc.latitude, curierLoc.longitude], {
          icon: this.createTrackBadgeIcon(curierEmoji, curierBg),
          zIndexOffset: 500
        })
          .addTo(this.trackMap)
          .bindPopup(popupHtml);
      } else {
        this.trackCurierMarker.setLatLng([curierLoc.latitude, curierLoc.longitude]);
        this.trackCurierMarker.setIcon(this.createTrackBadgeIcon(curierEmoji, curierBg));
        this.trackCurierMarker.setPopupContent(popupHtml);
      }
    }

    if (!this.trackBoundsFitted && allPoints.length > 0) {
      if (allPoints.length === 1) {
        this.trackMap.setView([allPoints[0].latitude, allPoints[0].longitude], 15);
      } else {
        this.trackMap.fitBounds(
          allPoints.map(p => [p.latitude, p.longitude] as [number, number]),
          { padding: [45, 45], maxZoom: 16 }
        );
      }
      this.trackBoundsFitted = true;
    }

    this.updateTrackRouteAndEta(order, c, curierLoc, branchLoc, deliveryLoc);
  }

  private async updateTrackRouteAndEta(
    order: Order,
    curier: CurierResponseDto | null,
    curierLoc: MapLocation | null,
    branchLoc: MapLocation | null,
    deliveryLoc: MapLocation | null
  ): Promise<void> {
    let points: MapLocation[] = [];
    let includePickupBuffer = false;
    let legLabel = '';

    if (curierLoc && deliveryLoc) {
      if (order.status === OrderStatus.Shipped || !branchLoc) {
        points = [curierLoc, deliveryLoc];
        legLabel = 'Kuryer → Yetkazish manzili';
      } else {
        const toBranchKm = this.mapService.calculateDistance(curierLoc, branchLoc);
        if (toBranchKm < 0.25) {
          points = [branchLoc, deliveryLoc];
          legLabel = 'Filial (olish +5 daq) → Yetkazish manzili';
        } else {
          points = [curierLoc, branchLoc, deliveryLoc];
          legLabel = 'Kuryer → Filial → Yetkazish manzili';
        }
        includePickupBuffer = true;
      }
    } else if (branchLoc && deliveryLoc) {
      points = [branchLoc, deliveryLoc];
      includePickupBuffer = order.status !== OrderStatus.Shipped;
      legLabel = 'Filial → Yetkazish manzili (kuryer GPS kutilmoqda)';
    } else if (curierLoc && branchLoc) {
      points = [curierLoc, branchLoc];
      legLabel = 'Kuryer ↔ Filial';
    } else {
      this.trackEstimate = null;
      this.trackLegLabel = '';
      return;
    }

    this.trackLegLabel = legLabel;
    const routeKey = `${order.id}:${order.status}:${points.length}:${curier?.vehicleType ?? 'x'}`;
    const curierMoved =
      !curierLoc ||
      !this.lastRouteCurierLoc ||
      this.mapService.calculateDistance(curierLoc, this.lastRouteCurierLoc) >= 0.05;

    if (this.lastRouteKey === routeKey && !curierMoved && this.trackEstimate) {
      return;
    }

    this.lastRouteKey = routeKey;
    this.lastRouteCurierLoc = curierLoc ? { ...curierLoc } : null;
    const sessionId = this.trackSessionId;

    const estimate = await this.mapService.estimateRoute(points, curier?.vehicleType, includePickupBuffer);
    if (sessionId !== this.trackSessionId || !this.showTrackCurierModal || !this.trackMap) {
      return;
    }

    this.trackEstimate = estimate;
    if (this.trackRouteLayer) {
      this.trackRouteLayer.remove();
      this.trackRouteLayer = undefined;
    }
    if (estimate.geometry.length >= 2) {
      this.trackRouteLayer = L.polyline(estimate.geometry, {
        color: '#4f46e5',
        weight: 4,
        opacity: 0.85,
        dashArray: estimate.isRoadRoute ? undefined : '8, 8'
      }).addTo(this.trackMap);
    }
  }

  private stopTrackTimer(): void {
    if (this.trackTimer) {
      clearInterval(this.trackTimer);
      this.trackTimer = null;
    }
  }

  private destroyTrackCurierMap(): void {
    if (this.trackRouteLayer) {
      this.trackRouteLayer.remove();
      this.trackRouteLayer = undefined;
    }
    if (this.trackMap) {
      this.trackMap.remove();
      this.trackMap = undefined;
    }
    this.trackCurierMarker = undefined;
    this.trackBranchMarker = undefined;
    this.trackDeliveryMarker = undefined;
    this.trackBoundsFitted = false;
    this.lastRouteKey = '';
    this.lastRouteCurierLoc = null;
  }

  closeTrackCurierModal(): void {
    this.trackSessionId++;
    this.stopTrackTimer();
    this.destroyTrackCurierMap();
    this.showTrackCurierModal = false;
    this.trackingOrder = null;
    this.trackedCurier = null;
    this.trackEstimate = null;
    this.trackLegLabel = '';
    this.trackLastUpdated = null;
  }

  getBranchName(branchId: number): string {
    const branch = this.branches.find(b => b.id === branchId);
    return branch ? (branch.name || branch.address || `Filial #${branchId}`) : `Filial #${branchId}`;
  }

  hasBranchCoords(branchId: number): boolean {
    const branch = this.branches.find(b => b.id === branchId);
    if (!branch || branch.latitude == null || branch.longitude == null) return false;
    const lat = Number(branch.latitude);
    const lng = Number(branch.longitude);
    return !isNaN(lat) && !isNaN(lng);
  }

  openCancelModal(order: Order): void {
    if (this.actionInProgress.has(order.id)) return;
    this.orderToCancel = order;
    this.cancelReason = '';
    this.cancelReasonError = false;
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    this.showCancelModal = false;
    this.orderToCancel = null;
    this.cancelReason = '';
    this.cancelReasonError = false;
  }

  confirmCancelOrder(): void {
    if (!this.orderToCancel || this.isCancelling) return;
    const orderId = this.orderToCancel.id;
    if (this.actionInProgress.has(orderId)) return;

    const reason = this.cancelReason.trim();
    if (this.isStaffOrderView() && !reason) {
      this.cancelReasonError = true;
      this.notification.error("Iltimos, bekor qilish sababini kiriting!");
      return;
    }

    this.cancelReasonError = false;
    this.isCancelling = true;
    this.actionInProgress.add(orderId);

    this.orderService.cancelOrder(orderId).subscribe({
      next: () => {
        this.isCancelling = false;
        this.notification.success(
          reason
            ? `#${orderId}-buyurtma bekor qilindi. Sabab: ${reason}`
            : `#${orderId}-buyurtma muvaffaqiyatli bekor qilindi.`
        );
        this.closeCancelModal();
        this.reloadOrder(orderId, () => this.actionInProgress.delete(orderId));
      },
      error: (err) => {
        this.isCancelling = false;
        this.actionInProgress.delete(orderId);
        this.notification.error(this.extractErrorMessage(err, 'Buyurtmani bekor qilishda xatolik yuz berdi.'));
      }
    });
  }

  // ========== Comment Modal Methods ==========

  canLeaveComment(order: Order): boolean {
    // Faqat mijoz (admin emas) va faqat yetkazilgan buyurtmalar uchun
    if (this.authState.isAdminMode() || this.authState.isAdminRole()) return false;
    const s = parseOrderStatus(order.status);
    return s === OrderStatus.Delivered;
  }

  openCommentModal(order: Order): void {
    this.orderForComment = order;
    this.selectedProductForComment = null;
    this.commentStarRating = 5;
    this.commentContent = '';
    this.showCommentModal = true;
  }

  closeCommentModal(): void {
    this.showCommentModal = false;
    this.orderForComment = null;
    this.selectedProductForComment = null;
  }

  selectProductForComment(item: OrderItem): void {
    this.selectedProductForComment = item;
  }

  setCommentRating(star: number): void {
    this.commentStarRating = star;
  }

  submitComment(): void {
    if (!this.selectedProductForComment || !this.commentContent || this.commentContent.length < 3) {
      return;
    }

    const userId = this.authState.currentUser()?.userId || this.authState.currentCustomerId();
    if (!userId) {
      this.notification.error("Sharh qoldirish uchun tizimga kiring!");
      return;
    }

    this.isSubmittingComment = true;

    const dto: CreateCommentDto = {
      productId: this.selectedProductForComment.productId,
      userId: userId,
      content: this.commentContent,
      starRating: this.commentStarRating
    };

    console.log('Sending comment DTO:', dto);

    this.commentService.create(dto).subscribe({
      next: (result) => {
        this.isSubmittingComment = false;
        if (result && result.id) {
          this.notification.success("Sharhingiz muvaffaqiyatli qabul qilindi!");
          this.closeCommentModal();
        } else {
          this.notification.error("Sharh saqlanmadi. Qaytadan urinib ko'ring.");
        }
      },
      error: (err) => {
        this.isSubmittingComment = false;
        const errorMsg = err?.message || err?.error?.message || "Sharh qo'shishda xatolik yuz berdi.";
        this.notification.error(errorMsg);
        console.error('Comment create error:', err);
      }
    });
  }

  // ========================================

  parseStatus(status: any): OrderStatus {
    return parseOrderStatus(status);
  }

  isOrderFinal(status: any): boolean {
    const s = parseOrderStatus(status);
    return s === OrderStatus.Delivered || s === OrderStatus.Cancelled;
  }

  getStatusLabel(status: any): string {
    const s = parseOrderStatus(status);
    const labels: Record<number, string> = {
      [OrderStatus.Pending]: 'Kutilmoqda',
      [OrderStatus.Confirmed]: 'Tasdiqlangan',
      [OrderStatus.AssignedToCourier]: 'Kuryerga biriktirilgan',
      [OrderStatus.Shipped]: "Jo'natildi",
      [OrderStatus.Delivered]: 'Yetkazildi',
      [OrderStatus.Cancelled]: 'Bekor qilindi',
      [OrderStatus.DeliveryFailed]: "Yetkazib bo'lmadi"
    };
    return labels[s] || "Noma'lum";
  }

  hasPaymentMismatch(order: Order): boolean {
    return !!this.getPaymentMismatchMessage(order);
  }

  getPaymentMismatchMessage(order: Order): string | null {
    const s = parseOrderStatus(order.status);
    const payment = this.getPayment(order.id) || (order.payment ? this.paymentService.normalizePayment(order.payment) : undefined);
    const ps = payment ? parsePaymentStatus(payment.status) : null;
    const statusLabel = this.getStatusLabel(order.status);
    const payLabel = payment ? this.getPaymentBadge(payment.status).label : "To'lov qilinmagan";

    // Yetkazildi, lekin to'lov tasdiqlanmagan
    if (s === OrderStatus.Delivered) {
      if (!payment || ps !== PaymentStatus.Completed) {
        return `Nomuvofiqlik: Buyurtma "${statusLabel}", lekin to'lov "${payLabel}"!`;
      }
      return null;
    }

    // Jo'natildi, lekin to'lov rad etilgan/bekor/qaytarilgan yoki naqdsiz to'lov hali tasdiqlanmagan
    if (s === OrderStatus.Shipped) {
      if (ps === PaymentStatus.Failed || ps === PaymentStatus.Cancelled || ps === PaymentStatus.Refunded) {
        return `Nomuvofiqlik: Buyurtma "${statusLabel}", lekin to'lov "${payLabel}"!`;
      }
      if ((!payment || ps === PaymentStatus.Pending) && payment?.paymentMethod !== 'Cash') {
        return `Nomuvofiqlik: Buyurtma "${statusLabel}", lekin to'lov "${payLabel}"!`;
      }
      return null;
    }

    // Bekor qilindi / Yetkazilmadi, lekin to'lov hali Tasdiqlangan
    if (s === OrderStatus.Cancelled || s === OrderStatus.DeliveryFailed) {
      if (ps === PaymentStatus.Completed) {
        return `Nomuvofiqlik: Buyurtma "${statusLabel}", lekin to'lov hali "${payLabel}"!`;
      }
      return null;
    }

    // Tasdiqlangan / Kuryerda, lekin to'lov rad etilgan / bekor / qaytarilgan
    if (s === OrderStatus.Confirmed || s === OrderStatus.AssignedToCourier) {
      if (ps === PaymentStatus.Failed || ps === PaymentStatus.Cancelled || ps === PaymentStatus.Refunded) {
        return `Nomuvofiqlik: Buyurtma "${statusLabel}", lekin to'lov "${payLabel}"!`;
      }
      return null;
    }

    // Kutilmoqda, lekin to'lov allaqachon Tasdiqlangan
    if (s === OrderStatus.Pending && ps === PaymentStatus.Completed) {
      return `Nomuvofiqlik: To'lov "${payLabel}", lekin buyurtma hali "${statusLabel}" holatida!`;
    }

    return null;
  }

  canSuperAdminOverride(order: Order): boolean {
    return this.authState.isSuperAdmin() && !this.isOrderFinal(order.status);
  }

  toggleOverrideMenu(order: Order): void {
    if (this.overrideMenuOrderId === order.id) {
      this.closeOverrideMenu();
    } else {
      this.overrideMenuOrderId = order.id;
      this.overrideNewStatus = null;
      this.overrideReason = '';
      this.overrideError = false;
    }
  }

  closeOverrideMenu(): void {
    this.overrideMenuOrderId = null;
    this.overrideNewStatus = null;
    this.overrideReason = '';
    this.overrideError = false;
  }

  submitOverrideStatus(order: Order): void {
    if (this.actionInProgress.has(order.id)) return;

    if (this.overrideNewStatus === null || this.overrideNewStatus === undefined) {
      this.overrideError = true;
      this.notification.error("Iltimos, yangi statusni tanlang!");
      return;
    }

    const reason = this.overrideReason.trim();
    if (!reason) {
      this.overrideError = true;
      this.notification.error("Qo'lda o'zgartirish uchun sabab kiritish majburiy!");
      return;
    }

    const newStatus = parseOrderStatus(this.overrideNewStatus);
    if (newStatus === parseOrderStatus(order.status)) {
      this.overrideError = true;
      this.notification.warning("Buyurtma allaqachon tanlangan statusda.");
      return;
    }

    this.overrideError = false;
    this.actionInProgress.add(order.id);

    this.orderService.updateStatus(order.id, newStatus).subscribe({
      next: () => {
        this.notification.success(`#${order.id} statusi "${this.getStatusLabel(newStatus)}" ga o'zgartirildi. Sabab: ${reason}`);
        this.closeOverrideMenu();
        this.reloadOrder(order.id, () => this.actionInProgress.delete(order.id));
      },
      error: (err) => {
        this.actionInProgress.delete(order.id);
        this.notification.error(this.extractErrorMessage(err, "Statusni qo'lda o'zgartirishda xatolik yuz berdi."));
      }
    });
  }

  private reloadOrder(orderId: number, onDone?: () => void): void {
    this.orderService.getById(orderId).subscribe({
      next: (freshOrder) => {
        if (!freshOrder) {
          onDone?.();
          this.loadOrders();
          return;
        }
        const replaceItem = (list: Order[]) => list.map(o => (o.id === orderId ? freshOrder : o));
        this.allOrders = replaceItem(this.allOrders);
        this.orders = replaceItem(this.orders);
        this.paginatedOrders = replaceItem(this.paginatedOrders);
        if (freshOrder.payment) {
          this.orderPayments.set(orderId, this.paymentService.normalizePayment(freshOrder.payment));
        }
        this.lastStatusCountKey = '';
        if (this.viewMode === 'my') {
          if (this.serverMyPagedActive) {
            this.loadOrders();
          } else {
            this.statusCounts = this.orderService.computeStatusCounts(this.allOrders);
            this.splitOrdersByType(false);
          }
        } else if (this.isServerPagedCurrentRequest()) {
          this.loadOrders();
        } else {
          this.statusCounts = this.orderService.computeStatusCounts(this.allOrders);
          this.applyFilters(false);
        }
        onDone?.();
      },
      error: () => {
        onDone?.();
        this.loadOrders();
      }
    });
  }

  private extractErrorMessage(err: any, fallback: string): string {
    return err?.error?.message || err?.message || fallback;
  }
}
