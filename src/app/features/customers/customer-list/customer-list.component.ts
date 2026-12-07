import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Customer, CreateCustomerDto, UpdateCustomerDto } from '../../../core/models/customer.model';
import { CustomerService } from '../../../core/services/customer.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CartService } from '../../../core/services/cart.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { getVisiblePages } from '../../../core/utils/pagination.utils';

@Component({
  selector: 'app-customer-list',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    ReactiveFormsModule, 
    LoadingSpinnerComponent, 
    EmptyStateComponent
  ],
  template: `
    <div class="container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Mijozlar Boshqaruvi va Profil</h1>
          <p class="page-subtitle">Ro'yxatdan o'tgan barcha mijozlar profillari va faol sessiyani boshqarish</p>
        </div>

        <button class="btn btn-primary" (click)="openCreateModal()">
          <span>➕</span> Yangi Mijoz Qo'shish
        </button>
      </div>

      <!-- Active Customer Highlight Card -->
      <div class="active-customer-banner card">
        <div class="banner-left">
          <div class="avatar-lg">
            {{ (activeCustomer?.name || 'M').charAt(0).toUpperCase() }}
          </div>
          <div>
            <div class="active-tag">Hozirgi Faol Sessiya</div>
            <h2 class="active-name">{{ activeCustomer?.name || ('Mijoz #' + authState.currentCustomerId()) }}</h2>
            <div class="active-details">
              <span>📧 {{ activeCustomer?.email || "Email kiritilmagan" }}</span>
              <span>📞 {{ activeCustomer?.phoneNumber || "Telefon kiritilmagan" }}</span>
              <span>📍 {{ activeCustomer?.address || "Manzil ko'rsatilmagan" }}</span>
            </div>
          </div>
        </div>
        <div class="banner-right">
          <span class="info-note">Savat va Buyurtmalar ushbu mijoz IDsi bilan bog'lanadi.</span>
        </div>
      </div>

      <!-- Filters Toolbar -->
      <div class="filters-bar card">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input
            type="text"
            class="form-control search-input"
            [(ngModel)]="searchTerm"
            (ngModelChange)="onSearchChange($event)"
            placeholder="Ism, email, telefon yoki #ID bo'yicha qidirish..."
          />
          <button *ngIf="searchTerm" type="button" class="clear-search-btn" (click)="clearSearch()">✕</button>
        </div>

        <select class="form-control filter-select" [(ngModel)]="selectedRole" (ngModelChange)="onFilterChange()">
          <option value="">Barcha rollar</option>
          <option value="Customer">Mijoz</option>
          <option value="Curier">Kuryer</option>
          <option value="BranchManager">Filial Mudiri</option>
          <option value="CompanyAdmin">Kompaniya Admini</option>
          <option value="SuperAdmin">Super Admin</option>
        </select>

        <select class="form-control filter-select" [(ngModel)]="sortOption" (ngModelChange)="onFilterChange()">
          <option value="created_desc">Eng yangi</option>
          <option value="created_asc">Eng eski</option>
          <option value="name_asc">Ism (A-Z)</option>
          <option value="name_desc">Ism (Z-A)</option>
        </select>
      </div>

      <app-loading-spinner *ngIf="isLoading" message="Mijozlar ro'yxati yuklanmoqda..."></app-loading-spinner>

      <app-empty-state 
        *ngIf="!isLoading && customers.length === 0"
        icon="👥"
        [title]="emptyTitle"
        [description]="emptyDescription"
        [actionText]="emptyActionText"
        (actionClick)="onEmptyAction()"
      ></app-empty-state>

      <!-- Customer Cards Grid -->
      <div class="customers-grid" *ngIf="!isLoading && customers.length > 0">
        <div 
          class="customer-card card" 
          *ngFor="let c of customers"
          [class.is-active-card]="c.id === authState.currentCustomerId()"
        >
          <div class="card-head">
            <div class="c-avatar">{{ c.name.charAt(0).toUpperCase() }}</div>
            <div class="c-title">
              <h3 class="c-name">{{ c.name }}</h3>
              <span class="c-id">ID: #{{ c.id }}</span>
            </div>
            <span class="active-badge" *ngIf="c.id === authState.currentCustomerId()">
              Faol
            </span>
          </div>

          <div class="c-info-list">
            <div class="c-info-row">
              <span class="c-label">Email:</span>
              <span class="c-val">{{ c.email }}</span>
            </div>
            <div class="c-info-row">
              <span class="c-label">Telefon:</span>
              <span class="c-val">{{ c.phoneNumber }}</span>
            </div>
            <div class="c-info-row">
              <span class="c-label">Manzil:</span>
              <span class="c-val">{{ c.address }}</span>
            </div>
            <div class="c-info-row" *ngIf="c.location">
              <span class="c-label">Lokatsiya:</span>
              <span class="c-val">{{ c.location }}</span>
            </div>
          </div>

          <div class="card-bottom">
            <button 
              class="btn btn-secondary btn-sm switch-btn"
              [disabled]="c.id === authState.currentCustomerId()"
              (click)="setActiveCustomer(c)"
            >
              {{ c.id === authState.currentCustomerId() ? '✔ Hozirgi tanlangan' : '👉 Faol qilish' }}
            </button>

            <div class="admin-btns" *ngIf="authState.isAdminMode()">
              <button class="btn btn-secondary btn-sm" (click)="openEditModal(c)" title="Tahrirlash">✏</button>
              <button class="btn btn-danger btn-sm" (click)="deleteCustomer(c)" title="O'chirish">🗑</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Server-Side Pagination -->
      <div class="pagination-bar card" *ngIf="!isLoading && totalCount > 0">
        <div class="pagination-info">
          Jami <strong>{{ totalCount }}</strong> ta foydalanuvchi
          <span *ngIf="totalPages > 1">(Sahifa <strong>{{ currentPage }}</strong> / <strong>{{ totalPages }}</strong>)</span>
        </div>

        <div class="pagination-controls" *ngIf="totalPages > 1">
          <button type="button" class="page-btn" [disabled]="!hasPreviousPage" (click)="goToPage(currentPage - 1)">← Oldingi</button>
          <button type="button" class="page-btn" *ngIf="visiblePages[0] > 1" (click)="goToPage(1)">1</button>
          <span class="page-dots" *ngIf="visiblePages[0] > 2">...</span>
          <button
            type="button"
            class="page-btn"
            *ngFor="let p of visiblePages"
            [class.active]="p === currentPage"
            (click)="goToPage(p)"
          >{{ p }}</button>
          <span class="page-dots" *ngIf="visiblePages[visiblePages.length - 1] < totalPages - 1">...</span>
          <button type="button" class="page-btn" *ngIf="visiblePages[visiblePages.length - 1] < totalPages" (click)="goToPage(totalPages)">{{ totalPages }}</button>
          <button type="button" class="page-btn" [disabled]="!hasNextPage" (click)="goToPage(currentPage + 1)">Keyingi →</button>
        </div>

        <div class="page-size-picker">
          <span class="size-label">Sahifada:</span>
          <select class="form-control size-select" [ngModel]="pageSize" (ngModelChange)="onPageSizeChange($event)">
            <option [ngValue]="12">12</option>
            <option [ngValue]="20">20</option>
            <option [ngValue]="50">50</option>
          </select>
        </div>
      </div>

      <!-- Create / Edit Customer Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3 class="modal-title">
              {{ modalTitle }}
            </h3>
            <button class="modal-close" (click)="closeModal()">✕</button>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="modal-body">
            <div class="form-group">
              <label class="form-label">To'liq Ismi *</label>
              <input type="text" class="form-control" formControlName="name" placeholder="Masalan: Sardor Aliyev" />
              <div class="form-error" *ngIf="form.get('name')?.touched && form.get('name')?.invalid">
                Ism kiritilishi shart (kamida 2 ta belgi).
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Email Manzili *</label>
                <input type="email" class="form-control" formControlName="email" placeholder="sardor@example.com" />
                <div class="form-error" *ngIf="form.get('email')?.touched && form.get('email')?.invalid">
                  To'g'ri email manzil kiriting.
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Telefon Raqami *</label>
                <input type="text" class="form-control" formControlName="phoneNumber" placeholder="+998 90 123 45 67" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Manzil *</label>
                <input type="text" class="form-control" formControlName="address" placeholder="Toshkent, Mirzo Ulug'bek" />
              </div>

              <div class="form-group">
                <label class="form-label">Lokatsiya / Hudud</label>
                <input type="text" class="form-control" formControlName="location" placeholder="Toshkent shahar" />
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeModal()">Bekor qilish</button>
              <button type="submit" class="btn btn-primary" [disabled]="form.invalid || isSubmitting">
                {{ isSubmitting ? 'Saqlanmoqda...' : (editingCustomer ? 'Saqlash' : 'Mijozni yaratish') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .page-title {
      font-size: 1.75rem;
      font-weight: 800;
      color: var(--secondary);
    }
    .page-subtitle {
      color: var(--text-muted);
      font-size: 0.875rem;
      margin-top: 0.25rem;
    }
    .active-customer-banner {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
      color: #ffffff;
      padding: 1.75rem 2rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5rem;
      margin-bottom: 2rem;
      flex-wrap: wrap;
    }
    .banner-left {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    .avatar-lg {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.2);
      border: 2px solid rgba(255, 255, 255, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      font-weight: 800;
    }
    .active-tag {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #93c5fd;
      font-weight: 700;
    }
    .active-name {
      font-size: 1.375rem;
      font-weight: 800;
      margin: 0.125rem 0 0.375rem;
    }
    .active-details {
      display: flex;
      gap: 1rem;
      font-size: 0.8125rem;
      color: #dbeafe;
      flex-wrap: wrap;
    }
    .info-note {
      font-size: 0.8125rem;
      color: #bfdbfe;
      background: rgba(0, 0, 0, 0.15);
      padding: 0.5rem 0.875rem;
      border-radius: var(--radius-sm);
    }
    .customers-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1.5rem;
    }
    .customer-card {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      border-radius: var(--radius-lg);
      transition: var(--transition);
    }
    .customer-card.is-active-card {
      border: 2px solid var(--primary);
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
    }
    .card-head {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }
    .c-avatar {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--primary-light);
      color: var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 1.125rem;
    }
    .c-title {
      flex: 1;
    }
    .c-name {
      font-size: 1.0625rem;
      font-weight: 700;
      color: var(--secondary);
    }
    .c-id {
      font-size: 0.75rem;
      color: var(--text-light);
    }
    .active-badge {
      background: var(--success-bg);
      color: var(--success);
      padding: 0.25rem 0.625rem;
      font-size: 0.75rem;
      font-weight: 700;
      border-radius: var(--radius-full);
    }
    .c-info-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      font-size: 0.8125rem;
      margin-bottom: 1.5rem;
    }
    .c-info-row {
      display: flex;
      gap: 0.5rem;
    }
    .c-label {
      color: var(--text-light);
      min-width: 65px;
    }
    .c-val {
      color: var(--secondary-light);
      font-weight: 500;
      word-break: break-all;
    }
    .card-bottom {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: auto;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
    }
    .switch-btn {
      flex: 1;
      margin-right: 0.5rem;
    }
    .admin-btns {
      display: flex;
      gap: 0.25rem;
    }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 500px) {
      .form-row { grid-template-columns: 1fr; }
    }
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid var(--border);
    }
    .modal-title {
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--text-main);
    }
    .modal-close {
      color: var(--text-light);
      font-size: 1.125rem;
    }
    .modal-body {
      padding: 1.5rem;
    }
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
    }
    .filters-bar {
      display: flex;
      gap: 0.85rem;
      padding: 1rem 1.25rem;
      margin-bottom: 1.5rem;
      align-items: center;
      flex-wrap: wrap;
    }
    .search-box {
      position: relative;
      flex: 1;
      min-width: 240px;
      display: flex;
      align-items: center;
    }
    .search-icon {
      position: absolute;
      left: 0.85rem;
      pointer-events: none;
      opacity: 0.65;
    }
    .search-input {
      padding-left: 2.35rem;
      padding-right: 2.2rem;
      width: 100%;
    }
    .clear-search-btn {
      position: absolute;
      right: 0.65rem;
      background: transparent;
      border: none;
      color: var(--text-light);
      cursor: pointer;
      font-size: 0.9rem;
    }
    .filter-select {
      width: auto;
      min-width: 170px;
    }
    .pagination-bar {
      margin-top: 1.75rem;
      margin-bottom: 1.5rem;
      padding: 1rem 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .pagination-info {
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    .pagination-controls {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-wrap: wrap;
    }
    .page-btn {
      min-width: 36px;
      height: 36px;
      padding: 0 0.7rem;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--secondary);
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: var(--transition);
    }
    .page-btn:hover:not(:disabled):not(.active) {
      background: var(--primary-light);
      border-color: var(--primary);
    }
    .page-btn.active {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .page-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .page-dots {
      color: var(--text-light);
      padding: 0 0.25rem;
    }
    .page-size-picker {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .size-label {
      font-size: 0.8125rem;
      color: var(--text-muted);
    }
    .size-select {
      width: auto;
      padding: 0.35rem 0.65rem;
    }
  `]
})
export class CustomerListComponent implements OnInit, OnDestroy {
  private customerService = inject(CustomerService);
  public authState = inject(AuthStateService);
  private cartService = inject(CartService);
  private notification = inject(NotificationService);
  private fb = inject(FormBuilder);

  customers: Customer[] = [];
  isLoading = true;
  private cachedActiveCustomer: Customer | null = null;

  searchTerm = '';
  selectedRole = '';
  sortOption = 'created_desc';
  private searchSubject = new Subject<string>();
  private sub = new Subscription();

  currentPage = 1;
  pageSize = 12;
  totalCount = 0;
  totalPages = 1;
  hasPreviousPage = false;
  hasNextPage = false;

  showModal = false;
  editingCustomer: Customer | null = null;
  isSubmitting = false;
  form!: FormGroup;

  get modalTitle(): string {
    return this.editingCustomer ? "Mijoz Ma'lumotlarini Tahrirlash" : "Yangi Mijoz Qo'shish";
  }

  get activeCustomer(): Customer | null {
    const id = this.authState.currentCustomerId();
    return (
      this.customers.find(c => c.id === id) ||
      (this.cachedActiveCustomer?.id === id ? this.cachedActiveCustomer : null) ||
      this.authState.currentCustomer()
    );
  }

  get hasActiveFilters(): boolean {
    return !!(this.searchTerm.trim() || this.selectedRole);
  }

  get emptyTitle(): string {
    return this.hasActiveFilters ? "Bu filtr bo'yicha mijoz topilmadi" : "Mijozlar mavjud emas";
  }

  get emptyDescription(): string {
    return this.hasActiveFilters
      ? "Qidiruv yoki rol filtrini o'zgartirib ko'ring."
      : "Hozircha tizimda birorta ham mijoz ro'yxatdan o'tmagan.";
  }

  get emptyActionText(): string {
    return this.hasActiveFilters ? "Filtrni tozalash" : "Mijoz qo'shish";
  }

  onEmptyAction(): void {
    if (this.hasActiveFilters) {
      this.resetFilters();
    } else {
      this.openCreateModal();
    }
  }

  get visiblePages(): number[] {
    return getVisiblePages(this.currentPage, this.totalPages);
  }

  ngOnInit(): void {
    this.initForm();
    this.sub.add(
      this.searchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(term => {
        this.searchTerm = term;
        this.currentPage = 1;
        this.loadCustomers();
      })
    );
    this.loadActiveCustomerIfNeeded();
    this.loadCustomers();
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  private initForm(): void {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: ['', Validators.required],
      address: ['', Validators.required],
      location: ['']
    });
  }

  private loadActiveCustomerIfNeeded(): void {
    const activeId = this.authState.currentCustomerId();
    if (!activeId || this.authState.currentCustomer()?.id === activeId) return;
    this.customerService.getById(activeId).subscribe({
      next: (cust) => {
        if (cust) {
          this.cachedActiveCustomer = cust;
          this.authState.setCustomer(cust);
        }
      },
      error: () => {}
    });
  }

  private buildServerQuery() {
    const filters: Record<string, string> = {};
    const term = this.searchTerm.trim();
    if (term) {
      const cleanId = term.replace(/^#/, '');
      if (/^\d+$/.test(cleanId)) {
        filters['id'] = cleanId;
      } else if (term.includes('@')) {
        filters['email'] = term;
      } else if (/^\+[\d\s()-]{3,}$/.test(term)) {
        filters['phoneNumber'] = term;
      } else {
        filters['name'] = term;
      }
    }
    if (this.selectedRole) {
      filters['role'] = this.selectedRole;
    }

    let sortBy = 'CreatedAt';
    let isDescending = true;
    switch (this.sortOption) {
      case 'created_asc':
        sortBy = 'CreatedAt';
        isDescending = false;
        break;
      case 'name_asc':
        sortBy = 'Name';
        isDescending = false;
        break;
      case 'name_desc':
        sortBy = 'Name';
        isDescending = true;
        break;
    }

    return {
      pageNumber: this.currentPage,
      pageSize: this.pageSize,
      sortBy,
      isDescending,
      ...(Object.keys(filters).length > 0 ? { filters } : {})
    };
  }

  loadCustomers(): void {
    this.isLoading = true;
    this.customerService.getAllPaged(this.buildServerQuery()).subscribe({
      next: (res) => {
        this.customers = res.items || [];
        this.totalCount = res.totalCount || 0;
        this.pageSize = res.pageSize || this.pageSize;
        this.currentPage = res.pageNumber || this.currentPage;
        this.totalPages = res.totalPages || Math.ceil(this.totalCount / this.pageSize) || 1;
        this.hasPreviousPage = res.hasPreviousPage ?? this.currentPage > 1;
        this.hasNextPage = res.hasNextPage ?? this.currentPage < this.totalPages;
        this.isLoading = false;
        const current = this.customers.find(c => c.id === this.authState.currentCustomerId());
        if (current) {
          this.cachedActiveCustomer = current;
          this.authState.setCustomer(current);
        }
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  onSearchChange(term: string): void {
    this.searchSubject.next(term);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.currentPage = 1;
    this.loadCustomers();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadCustomers();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedRole = '';
    this.sortOption = 'created_desc';
    this.currentPage = 1;
    this.loadCustomers();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage || this.isLoading) return;
    this.currentPage = page;
    this.loadCustomers();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onPageSizeChange(newSize: number): void {
    this.pageSize = Number(newSize) || 12;
    this.currentPage = 1;
    this.loadCustomers();
  }

  setActiveCustomer(customer: Customer): void {
    this.authState.setCustomer(customer);
    this.notification.success(`Faol mijoz "${customer.name}" (#${customer.id}) ga o'zgartirildi.`);
    // Refresh cart for newly activated customer
    this.cartService.getByCustomerId(customer.id).subscribe({ error: () => {} });
  }

  openCreateModal(): void {
    this.editingCustomer = null;
    this.form.reset();
    this.showModal = true;
  }

  openEditModal(customer: Customer): void {
    this.editingCustomer = customer;
    this.form.patchValue({
      name: customer.name,
      email: customer.email,
      phoneNumber: customer.phoneNumber,
      address: customer.address,
      location: customer.location
    });
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.editingCustomer = null;
  }

  onSubmit(): void {
    if (this.form.invalid) return;
    this.isSubmitting = true;

    const val = this.form.value;

    if (this.editingCustomer) {
      const updateDto: UpdateCustomerDto = {
        id: this.editingCustomer.id,
        name: val.name,
        email: val.email,
        phoneNumber: val.phoneNumber,
        address: val.address,
        location: val.location || ''
      };

      this.customerService.update(updateDto).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.notification.success("Mijoz ma'lumotlari yangilandi!");
          this.closeModal();
          this.loadCustomers();
        },
        error: () => {
          this.isSubmitting = false;
        }
      });
    } else {
      const createDto: CreateCustomerDto = {
        name: val.name,
        email: val.email,
        phoneNumber: val.phoneNumber,
        address: val.address,
        location: val.location || ''
      };

      this.customerService.create(createDto).subscribe({
        next: (created) => {
          this.isSubmitting = false;
          this.notification.success("Yangi mijoz ro'yxatdan o'tkazildi!");
          this.closeModal();
          this.loadCustomers();
        },
        error: () => {
          this.isSubmitting = false;
        }
      });
    }
  }

  deleteCustomer(customer: Customer): void {
    if (!confirm(`"${customer.name}" mijozini o'chirmoqchimisiz?`)) return;

    this.customerService.delete(customer.id).subscribe({
      next: () => {
        this.notification.success(`"${customer.name}" o'chirildi.`);
        if (this.customers.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.loadCustomers();
      },
      error: () => {}
    });
  }
}
