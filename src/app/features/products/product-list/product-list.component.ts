import { Component, inject, OnInit, DestroyRef, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime, fromEvent } from 'rxjs';
import { Product, CreateProductDto, UpdateProductDto, PagedResult } from '../../../core/models/product.model';
import { Category } from '../../../core/models/category.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { ProductService, ProductQuery } from '../../../core/services/product.service';
import { CategoryService } from '../../../core/services/category.service';
import { CompanyService } from '../../../core/services/company.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TelegramService } from '../../../core/services/telegram.service';
import { ProductFormModalComponent } from '../product-form-modal/product-form-modal.component';
import { DropdownComponent, DropdownOption } from '../../../shared/components/dropdown/dropdown.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductCardSkeletonComponent } from '../product-card/product-card-skeleton.component';
import { NearViewportDirective } from '../../../shared/directives/near-viewport.directive';
import { QuickCartService } from '../quick-cart.service';
import { ProductListMemoryService } from './product-list-memory.service';

interface SortOption {
  value: string;
  label: string;
  icon: string;
  sortBy: string;
  isDescending: boolean;
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    FormsModule,
    ProductFormModalComponent,
    ProductCardComponent,
    ProductCardSkeletonComponent,
    DropdownComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NearViewportDirective
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.css'
})
export class ProductListComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private companyService = inject(CompanyService);
  private memory = inject(ProductListMemoryService);
  private notification = inject(NotificationService);
  private destroyRef = inject(DestroyRef);
  tg = inject(TelegramService);
  authState = inject(AuthStateService);
  quickCart = inject(QuickCartService);

  // Signals
  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  branches = signal<CompanyBranch[]>([]);

  isLoading = signal(true);
  isSearching = signal(false);
  hasError = signal(false);
  categoriesLoaded = signal(false);

  searchQuery = signal('');
  selectedCategoryId = signal<number | null>(null);
  selectedBranchId = signal<number | null>(null);
  sortBy = signal('newest');

  /** Oxirgi yuklangan sahifa. Keyingisi mijoz ro'yxat oxiriga yetmasdan so'raladi */
  private page = 0;
  private readonly PAGE_SIZE = 24;
  totalItems = signal(0);
  hasNext = signal(false);
  isLoadingMore = signal(false);
  loadMoreFailed = signal(false);
  isFarDown = signal(false);

  showModal = signal(false);
  editingProduct = signal<Product | null>(null);

  private searchSubject = new Subject<void>();
  private loadedSearch = '';
  private urlKey: string | null = null;
  private request?: Subscription;
  /** Orqaga qaytib kelinganda oldingi ro'yxat tiklanadi */
  private isReturning = this.router.getCurrentNavigation()?.trigger === 'popstate';
  skeletonItems = Array(8).fill(0);
  moreSkeletonItems = Array(4).fill(0);
  readonly LOW_STOCK_THRESHOLD = 5;

  sortOptions: SortOption[] = [
    { value: 'newest', label: 'Yangilari birinchi', icon: '✨', sortBy: 'CreatedAt', isDescending: true },
    { value: 'price-asc', label: 'Arzonroq birinchi', icon: '💰', sortBy: 'Price', isDescending: false },
    { value: 'price-desc', label: 'Qimmatroq birinchi', icon: '💎', sortBy: 'Price', isDescending: true },
    { value: 'name-asc', label: 'Nom A-Z', icon: '🔤', sortBy: 'Name', isDescending: false }
  ];

  sortDropdownOptions: DropdownOption[] = this.sortOptions.map(opt => ({
    value: opt.value,
    label: opt.label
  }));

  /** Kompaniya yoki filial adminining o'z filiallari. Boshqa rollarda cheklov yo'q: null */
  private ownBranchIds = computed<Set<number> | null>(() => {
    if (this.authState.isBranchManager()) return new Set([Number(this.authState.userBranchId())]);
    if (!this.authState.isCompanyAdmin()) return null;
    const companyId = Number(this.authState.userCompanyId());
    return new Set(this.branches().filter(b => Number(b.companyId) === companyId).map(b => b.id));
  });

  // Computed - allLabel dropdown tomonidan boshqariladi, shu sababli "Barcha..." options'da yo'q
  categoryOptions = computed<DropdownOption[]>(() => {
    const cats = this.categories();
    return cats.map(c => ({ value: c.id, label: c.title }));
  });

  branchOptions = computed<DropdownOption[]>(() => {
    const own = this.ownBranchIds();
    const branchesList = own ? this.branches().filter(b => own.has(b.id)) : this.branches();
    return branchesList.map(b => ({ value: b.id, label: b.name }));
  });

  hasActiveFilters = computed(() => {
    return !!this.searchQuery() || this.selectedCategoryId() !== null || this.selectedBranchId() !== null;
  });

  canManage = computed(() => this.authState.isAdminMode() || this.authState.isAdminRole());

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      if (this.searchQuery() === this.loadedSearch) {
        this.isSearching.set(false);
        return;
      }
      this.updateUrlParams();
      this.loadData();
    });

    this.route.queryParams.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(params => {
      // O'zimiz yozgan manzil: ro'yxat allaqachon yuklanmoqda
      if (this.urlKey === this.filterKey(params)) return;

      const isFirst = this.urlKey === null;
      this.urlKey = this.filterKey(params);
      this.searchQuery.set(params['search'] || '');
      this.selectedCategoryId.set(Number(params['categoryId']) || null);
      this.selectedBranchId.set(Number(params['branchId']) || null);
      this.sortBy.set(params['sort'] || 'newest');

      if (!(isFirst && this.isReturning && this.restoreList())) {
        this.loadData();
      }
    });

    // Internet qaytsa, to'xtab qolgan yuklash o'zi davom etadi
    fromEvent(window, 'online').pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      if (this.loadMoreFailed()) this.loadMore();
    });

    this.destroyRef.onDestroy(() => {
      this.request?.unsubscribe();
      this.quickCart.flush();
      this.saveList();
    });

    // Load categories
    this.categoryService.getAll().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (cats) => {
        this.categories.set((cats || []).filter(c => c.isActive));
        this.categoriesLoaded.set(true);
      },
      error: () => this.categoriesLoaded.set(true)
    });

    // Load branches
    this.companyService.getAllBranches().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (branchesList) => {
        this.branches.set(branchesList || []);
      }
    });
  }

  private fetchProducts(pageNumber: number) {
    const sortOption = this.sortOptions.find(o => o.value === this.sortBy());
    const query: ProductQuery = {
      pageNumber,
      pageSize: this.PAGE_SIZE,
      search: this.searchQuery() || undefined,
      categoryId: this.selectedCategoryId() || undefined,
      companyBranchId: this.selectedBranchId() || (this.authState.isBranchManager() ? this.authState.userBranchId() || undefined : undefined),
      sortBy: sortOption?.sortBy,
      isDescending: sortOption?.isDescending
    };

    return this.productService.getPaged(query);
  }

  /** Ro'yxatni boshidan yuklaydi. Oldingi so'rov hali kelmagan bo'lsa, bekor qilinadi */
  loadData(): void {
    this.request?.unsubscribe();
    this.loadedSearch = this.searchQuery();
    this.isLoading.set(true);
    this.hasError.set(false);
    this.isLoadingMore.set(false);
    this.loadMoreFailed.set(false);
    if (this.isFarDown()) this.scrollToTop();

    this.request = this.fetchProducts(1).subscribe({
      next: res => {
        this.products.set([]);
        this.applyPage(res, 1);
        this.isLoading.set(false);
        this.isSearching.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
        this.isSearching.set(false);
      }
    });
  }

  loadMore(): void {
    if (this.isLoading() || this.isLoadingMore() || !this.hasNext()) return;
    this.isLoadingMore.set(true);
    this.loadMoreFailed.set(false);

    const next = this.page + 1;
    this.request = this.fetchProducts(next).subscribe({
      next: res => {
        this.applyPage(res, next);
        this.isLoadingMore.set(false);
      },
      error: () => {
        this.loadMoreFailed.set(true);
        this.isLoadingMore.set(false);
      }
    });
  }

  private applyPage(res: PagedResult<Product> | Product[] | null, page: number): void {
    const items = (Array.isArray(res) ? res : res?.items) ?? [];
    // Yuklash orasida yangi mahsulot qo'shilsa, sahifalar suriladi va bir mahsulot ikki marta kelishi mumkin
    const known = new Set(this.products().map(p => p.id));
    this.products.update(list => [...list, ...items.filter(p => !known.has(p.id))]);

    this.page = page;
    if (Array.isArray(res) || !res) {
      this.totalItems.set(items.length);
      this.hasNext.set(false);
    } else {
      this.totalItems.set(res.totalCount);
      this.hasNext.set(items.length > 0 && (res.hasNextPage ?? page < res.totalPages));
    }
  }

  private memoryKey(): string {
    return `${this.authState.currentCustomerId()}|${this.authState.userRole()}|${this.urlKey}`;
  }

  private saveList(): void {
    if (this.isLoading() || this.hasError() || !this.products().length) return;
    this.memory.save(this.memoryKey(), {
      products: this.products(),
      totalItems: this.totalItems(),
      page: this.page,
      hasNext: this.hasNext(),
      categories: this.categories(),
      branches: this.branches()
    });
  }

  private restoreList(): boolean {
    const state = this.memory.restore(this.memoryKey());
    if (!state) return false;

    this.loadedSearch = this.searchQuery();
    this.products.set(state.products);
    this.totalItems.set(state.totalItems);
    this.page = state.page;
    this.hasNext.set(state.hasNext);
    this.categories.set(state.categories);
    this.categoriesLoaded.set(state.categories.length > 0);
    this.branches.set(state.branches);
    this.isLoading.set(false);
    return true;
  }

  private filterKey(params: Params): string {
    return ['search', 'categoryId', 'branchId', 'sort'].map(name => params[name] ?? '').join('|');
  }

  updateUrlParams(): void {
    const queryParams: Record<string, string | number | null> = {};

    if (this.searchQuery()) {
      queryParams['search'] = this.searchQuery();
    }
    if (this.selectedCategoryId()) {
      queryParams['categoryId'] = this.selectedCategoryId();
    }
    if (this.selectedBranchId()) {
      queryParams['branchId'] = this.selectedBranchId();
    }
    if (this.sortBy() !== 'newest') {
      queryParams['sort'] = this.sortBy();
    }

    this.urlKey = this.filterKey(queryParams);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: '',
      replaceUrl: true
    });
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.isSearching.set(true);
    this.searchSubject.next();
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.isSearching.set(false);
    this.updateUrlParams();
    this.loadData();
  }

  selectCategory(categoryId: string | number | null): void {
    const id = categoryId === null ? null : Number(categoryId);
    if (this.selectedCategoryId() === id) return;
    this.tg.hapticImpact('light');
    this.selectedCategoryId.set(id);
    this.updateUrlParams();
    this.loadData();
  }

  selectBranch(branchId: string | number | null): void {
    const id = branchId === null ? null : Number(branchId);
    if (this.selectedBranchId() === id) return;
    this.tg.hapticImpact('light');
    this.selectedBranchId.set(id);
    this.updateUrlParams();
    this.loadData();
  }

  selectSort(value: string | number | null): void {
    const sortValue = String(value || 'newest');
    if (this.sortBy() === sortValue) return;
    this.sortBy.set(sortValue);
    this.updateUrlParams();
    this.loadData();
  }

  getSelectedCategoryName(): string {
    const catId = this.selectedCategoryId();
    const cat = this.categories().find(c => String(c.id) === String(catId));
    return cat ? cat.title : '';
  }

  getSelectedBranchName(): string {
    const branchId = this.selectedBranchId();
    const branch = this.branches().find(b => String(b.id) === String(branchId));
    return branch ? branch.name : '';
  }

  getBranchName(branchId: number): string {
    const branch = this.branches().find(b => b.id === branchId);
    return branch ? branch.name : `Filial #${branchId}`;
  }

  branchLabel(product: Product): string {
    if (this.selectedBranchId()) return this.getSelectedBranchName();
    return product.companyBranchId ? this.getBranchName(product.companyBranchId) : '';
  }

  getActiveFiltersDescription(): string {
    const parts: string[] = [];

    if (this.searchQuery()) {
      parts.push(`"${this.searchQuery()}"`);
    }

    const catName = this.getSelectedCategoryName();
    if (catName) {
      parts.push(catName);
    }

    const branchName = this.getSelectedBranchName();
    if (branchName) {
      parts.push(branchName);
    }

    return parts.join(' · ') || 'Tanlangan filtrlar';
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategoryId.set(null);
    this.selectedBranchId.set(null);
    this.sortBy.set('newest');
    this.updateUrlParams();
    this.loadData();
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  changeQuantity(product: Product, step: number): void {
    this.tg.hapticImpact('light');
    this.quickCart.change(product, step);
  }

  /** Kompaniya va filial admini faqat o'z filialidagi mahsulotni tahrirlaydi va o'chiradi */
  canManageProduct(product: Product): boolean {
    const own = this.ownBranchIds();
    return this.canManage() && (!own || own.has(product.companyBranchId ?? 0));
  }

  openCreateModal(): void {
    this.editingProduct.set(null);
    this.showModal.set(true);
  }

  openEditModal(product: Product): void {
    this.editingProduct.set(product);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingProduct.set(null);
  }

  onSaveProduct(dto: CreateProductDto | UpdateProductDto): void {
    if ('id' in dto) {
      this.productService.update(dto).subscribe({
        next: () => {
          this.notification.success("Mahsulot muvaffaqiyatli yangilandi!");
          this.closeModal();
          this.refreshProduct(dto.id);
        },
        error: () => {
          this.closeModal();
        }
      });
    } else {
      this.productService.create(dto).subscribe({
        next: () => {
          this.notification.success("Yangi mahsulot yaratildi!");
          this.closeModal();
          this.loadData();
        },
        error: () => {
          this.closeModal();
        }
      });
    }
  }

  deleteProduct(product: Product): void {
    if (!confirm(`Haqiqatan ham "${product.name}" mahsulotini o'chirmoqchimisiz?`)) {
      return;
    }

    this.productService.delete(product.id).subscribe({
      next: () => {
        this.notification.success(`"${product.name}" o'chirildi.`);
        this.products.update(list => list.filter(p => p.id !== product.id));
        this.totalItems.update(total => Math.max(0, total - 1));
        // Keyingi mahsulotlar bittaga surildi: oxirgi sahifa qayta so'ralsa, hech biri tushib qolmaydi
        if (this.hasNext()) this.page = Math.max(0, this.page - 1);
      }
    });
  }

  /** Tahrirlangan mahsulot o'z joyida yangilanadi, ro'yxat boshiga qaytmaydi */
  private refreshProduct(id: number): void {
    this.productService.getById(id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: fresh => this.products.update(list => list.map(p => (p.id === id ? { ...p, ...fresh } : p))),
      error: () => this.loadData()
    });
  }
}
