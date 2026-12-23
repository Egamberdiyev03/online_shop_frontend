import { Component, inject, OnInit, DestroyRef, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of, catchError, tap } from 'rxjs';
import { Product, CreateProductDto, UpdateProductDto } from '../../../core/models/product.model';
import { Category } from '../../../core/models/category.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { ProductService, ProductQuery } from '../../../core/services/product.service';
import { CategoryService } from '../../../core/services/category.service';
import { CompanyService } from '../../../core/services/company.service';
import { CartService } from '../../../core/services/cart.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TelegramService } from '../../../core/services/telegram.service';
import { ProductFormModalComponent } from '../product-form-modal/product-form-modal.component';
import { DropdownComponent, DropdownOption } from '../../../shared/components/dropdown/dropdown.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductCardSkeletonComponent } from '../product-card/product-card-skeleton.component';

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
    ErrorStateComponent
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
  private cartService = inject(CartService);
  private notification = inject(NotificationService);
  private destroyRef = inject(DestroyRef);
  tg = inject(TelegramService);
  authState = inject(AuthStateService);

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

  currentPage = signal(1);
  pageSize = signal(12);
  totalItems = signal(0);
  totalPages = signal(1);
  hasPrevious = signal(false);
  hasNext = signal(false);

  showModal = signal(false);
  editingProduct = signal<Product | null>(null);
  addingProductId = signal<number | null>(null);

  private searchSubject = new Subject<string>();
  skeletonItems = Array(8).fill(0);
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

  // Computed - allLabel dropdown tomonidan boshqariladi, shu sababli "Barcha..." options'da yo'q
  categoryOptions = computed<DropdownOption[]>(() => {
    const cats = this.categories();
    return cats.map(c => ({ value: c.id, label: c.title }));
  });

  branchOptions = computed<DropdownOption[]>(() => {
    const branchesList = this.branches();
    return branchesList.map(b => ({ value: b.id, label: b.name }));
  });

  hasActiveFilters = computed(() => {
    return !!this.searchQuery() || this.selectedCategoryId() !== null || this.selectedBranchId() !== null;
  });

  canManage = computed(() => this.authState.isAdminMode() || this.authState.isAdminRole());
  showCardActions = computed(() => this.authState.canUseCart() || this.canManage());

  visiblePages = computed(() => {
    const current = this.currentPage();
    const total = this.totalPages();
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  });

  ngOnInit(): void {
    // Setup debounced search
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      tap(() => {
        this.currentPage.set(1);
        this.updateUrlParams();
      }),
      switchMap(() => {
        this.isLoading.set(true);
        this.hasError.set(false);
        return this.fetchProducts().pipe(
          catchError(() => {
            this.hasError.set(true);
            this.isLoading.set(false);
            this.isSearching.set(false);
            return of(null);
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((res) => {
      this.isSearching.set(false);
      if (res) {
        this.handlePagedResult(res);
      }
      this.isLoading.set(false);
    });

    // Read query params
    this.route.queryParams.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(params => {
      let shouldLoad = false;

      if (params['search'] !== undefined && params['search'] !== this.searchQuery()) {
        this.searchQuery.set(params['search'] || '');
        shouldLoad = true;
      }
      if (params['categoryId'] !== undefined) {
        const catId = params['categoryId'] ? Number(params['categoryId']) : null;
        if (catId !== this.selectedCategoryId()) {
          this.selectedCategoryId.set(catId);
          shouldLoad = true;
        }
      }
      if (params['branchId'] !== undefined) {
        const branchId = params['branchId'] ? Number(params['branchId']) : null;
        if (branchId !== this.selectedBranchId()) {
          this.selectedBranchId.set(branchId);
          shouldLoad = true;
        }
      }
      if (params['sort'] !== undefined && params['sort'] !== this.sortBy()) {
        this.sortBy.set(params['sort'] || 'newest');
        shouldLoad = true;
      }
      if (params['page'] !== undefined) {
        const page = Number(params['page']) || 1;
        if (page !== this.currentPage()) {
          this.currentPage.set(page);
          shouldLoad = true;
        }
      }

      if (shouldLoad || this.products().length === 0) {
        this.loadData();
      }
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

  private fetchProducts() {
    const sortOption = this.sortOptions.find(o => o.value === this.sortBy());
    const query: ProductQuery = {
      pageNumber: this.currentPage(),
      pageSize: this.pageSize(),
      search: this.searchQuery() || undefined,
      categoryId: this.selectedCategoryId() || undefined,
      companyBranchId: this.selectedBranchId() || (this.authState.isBranchManager() ? this.authState.userBranchId() || undefined : undefined),
      sortBy: sortOption?.sortBy,
      isDescending: sortOption?.isDescending
    };

    return this.productService.getPaged(query);
  }

  private handlePagedResult(res: any): void {
    if (res && res.items) {
      this.products.set(res.items);
      this.totalItems.set(res.totalCount);
      this.totalPages.set(res.totalPages || 1);
      this.hasPrevious.set(res.hasPreviousPage);
      this.hasNext.set(res.hasNextPage);
    } else if (Array.isArray(res)) {
      this.products.set(res);
      this.totalItems.set(res.length);
      this.totalPages.set(Math.ceil(res.length / this.pageSize()) || 1);
    }
  }

  loadData(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.fetchProducts().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (res) => {
        this.handlePagedResult(res);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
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
    if (this.currentPage() > 1) {
      queryParams['page'] = this.currentPage();
    }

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
    this.searchSubject.next(value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.isSearching.set(false);
    this.currentPage.set(1);
    this.updateUrlParams();
    this.loadData();
  }

  selectCategory(categoryId: string | number | null): void {
    const id = categoryId === null ? null : Number(categoryId);
    if (this.selectedCategoryId() === id) return;
    this.tg.hapticImpact('light');
    this.selectedCategoryId.set(id);
    this.currentPage.set(1);
    this.updateUrlParams();
    this.loadData();
  }

  selectBranch(branchId: string | number | null): void {
    const id = branchId === null ? null : Number(branchId);
    if (this.selectedBranchId() === id) return;
    this.tg.hapticImpact('light');
    this.selectedBranchId.set(id);
    this.currentPage.set(1);
    this.updateUrlParams();
    this.loadData();
  }

  selectSort(value: string | number | null): void {
    const sortValue = String(value || 'newest');
    if (this.sortBy() === sortValue) return;
    this.sortBy.set(sortValue);
    this.currentPage.set(1);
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
    return product.companyBranchId ? this.getBranchName(product.companyBranchId) : "Filial ko'rsatilmagan";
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
    this.currentPage.set(1);
    this.updateUrlParams();
    this.loadData();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages() || p === this.currentPage()) return;
    this.tg.hapticImpact('light');
    this.currentPage.set(p);
    this.updateUrlParams();
    this.loadData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  nextPage(): void {
    if (this.hasNext()) {
      this.goToPage(this.currentPage() + 1);
    }
  }

  prevPage(): void {
    if (this.hasPrevious()) {
      this.goToPage(this.currentPage() - 1);
    }
  }

  onPageSizeChange(newSize: string | number): void {
    this.tg.hapticImpact('light');
    this.pageSize.set(Number(newSize));
    this.currentPage.set(1);
    this.updateUrlParams();
    this.loadData();
  }

  addToCart(product: Product): void {
    const customerId = this.authState.currentCustomerId();
    this.addingProductId.set(product.id);

    this.cartService.addItem(customerId, product.id, 1).subscribe({
      next: (success) => {
        this.addingProductId.set(null);
        if (success) {
          this.notification.success(`"${product.name}" savatga qo'shildi!`);
        }
      },
      error: () => {
        this.addingProductId.set(null);
      }
    });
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
          this.loadData();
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
        this.loadData();
      }
    });
  }
}
