import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { Customer } from '../../../core/models/customer.model';
import { CustomerService } from '../../../core/services/customer.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { getVisiblePages } from '../../../core/utils/pagination.utils';

const ROLE_LABELS: Record<string, string> = {
  Customer: 'Mijoz',
  Curier: 'Kuryer',
  BranchManager: 'Filial Mudiri',
  BranchAdmin: 'Filial Admin',
  CompanyAdmin: 'Kompaniya Admini',
  SuperAdmin: 'Super Admin'
};

@Component({
  selector: 'app-customer-list',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    LoadingSpinnerComponent, 
    EmptyStateComponent
  ],
  template: `
    <div class="container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Mijozlar</h1>
          <p class="page-subtitle">Ro'yxatdan o'tgan barcha foydalanuvchilarni ko'rish va qidirish</p>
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
        (actionClick)="resetFilters()"
      ></app-empty-state>

      <!-- Customer Cards Grid -->
      <div class="customers-grid" *ngIf="!isLoading && customers.length > 0">
        <div 
          class="customer-card card" 
          *ngFor="let c of customers"
        >
          <div class="card-head">
            <div class="c-avatar">{{ c.name.charAt(0).toUpperCase() }}</div>
            <div class="c-title">
              <h3 class="c-name">{{ c.name }}</h3>
              <div class="c-meta">
                <span class="c-id">ID: #{{ c.id }}</span>
                <span
                  *ngIf="c.role"
                  class="c-role"
                  [class.c-role-staff]="c.role !== 'Customer'"
                >{{ roleLabel(c.role) }}</span>
              </div>
            </div>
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
    </div>
  `,
  styles: [`
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1.25rem;
    }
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
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .c-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 0.25rem;
    }
    .c-role {
      padding: 0.15rem 0.6rem;
      border-radius: 999px;
      border: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 0.75rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .c-role-staff {
      background: var(--primary-light);
      border-color: var(--primary);
      color: var(--secondary);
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
    .c-info-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      font-size: 0.8125rem;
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

  customers: Customer[] = [];
  isLoading = true;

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
    return this.hasActiveFilters ? "Filtrni tozalash" : "";
  }

  roleLabel(role: string): string {
    return ROLE_LABELS[role] ?? role;
  }

  get visiblePages(): number[] {
    return getVisiblePages(this.currentPage, this.totalPages);
  }

  ngOnInit(): void {
    this.sub.add(
      this.searchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(term => {
        this.searchTerm = term;
        this.currentPage = 1;
        this.loadCustomers();
      })
    );
    this.loadCustomers();
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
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
}
