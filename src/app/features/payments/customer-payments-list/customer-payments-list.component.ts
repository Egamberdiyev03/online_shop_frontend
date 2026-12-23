import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { isPaidAtBranch } from '../../../core/utils/pickup.utils';
import { PaymentService } from '../../../core/services/payment.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { PaymentListItem, PaymentStatus, PaymentFilter, isValidDisplayDate } from '../../../core/models/payment.model';
import { PaymentStatusBadgeComponent } from '../../../shared/components/payment-status-badge/payment-status-badge.component';

@Component({
  selector: 'app-customer-payments-list',
  standalone: true,
  imports: [CommonModule, RouterModule, PaymentStatusBadgeComponent],
  template: `
    <div class="customer-payments-wrapper">
      <!-- Page Header -->
      <div class="page-header">
        <div class="header-left">
          <div class="breadcrumb-nav">
            <a routerLink="/products" class="breadcrumb-link">Bosh sahifa</a>
            <span class="breadcrumb-sep">&gt;</span>
            <span class="breadcrumb-current">Mening to‘lovlarim</span>
          </div>
          <h1 class="page-title">💳 Mening To‘lovlarim</h1>
          <p class="page-subtitle">Barcha buyurtmalaringiz uchun amalga oshirilgan to‘lovlar va cheklar holati</p>
        </div>

        <div class="header-right">
          <a routerLink="/orders" class="btn btn-secondary orders-link-btn">
            📦 Buyurtmalarimga o‘tish
          </a>
        </div>
      </div>

      <!-- Filter Status Chips -->
      <div class="filter-chips-row">
        <button 
          type="button" 
          class="chip-btn" 
          [class.active]="selectedStatus === null"
          (click)="setStatusFilter(null)"
        >
          Barchasi ({{ statusCounts.all }})
        </button>

        <button 
          type="button" 
          class="chip-btn" 
          [class.active]="selectedStatus === PaymentStatus.Pending"
          (click)="setStatusFilter(PaymentStatus.Pending)"
        >
          ⏳ Kutilmoqda ({{ statusCounts.pending }})
        </button>

        <button 
          type="button" 
          class="chip-btn" 
          [class.active]="selectedStatus === PaymentStatus.Completed"
          (click)="setStatusFilter(PaymentStatus.Completed)"
        >
          ✅ Tasdiqlangan ({{ statusCounts.completed }})
        </button>

        <button 
          type="button" 
          class="chip-btn" 
          [class.active]="selectedStatus === PaymentStatus.Failed"
          (click)="setStatusFilter(PaymentStatus.Failed)"
        >
          ❌ Rad etilgan ({{ statusCounts.failed }})
        </button>
      </div>

      <!-- Loading State -->
      <div class="loading-grid" *ngIf="isLoading">
        <div class="skeleton-card" *ngFor="let i of [1,2,3,4]">
          <div class="sk-header"></div>
          <div class="sk-line"></div>
          <div class="sk-line w-75"></div>
          <div class="sk-footer"></div>
        </div>
      </div>

      <!-- Error State -->
      <div class="error-container" *ngIf="hasError && !isLoading">
        <div class="error-icon">⚠️</div>
        <h3 class="error-title">To‘lovlarni yuklashda xatolik yuz berdi</h3>
        <p class="error-message">Ma‘lumotlarni yuklashda muammo yuzaga keldi. Iltimos, qayta urinib ko‘ring.</p>
        <button class="btn btn-primary" (click)="loadPayments()">Qayta urinish</button>
      </div>

      <!-- Empty State -->
      <div class="empty-state-card" *ngIf="!isLoading && !hasError && filteredPayments.length === 0">
        <div class="empty-icon">🧾</div>
        <h2 class="empty-title">
          {{ selectedStatus !== null ? "Ushbu holatda to'lovlar mavjud emas" : "Sizda hali to'lovlar yo'q" }}
        </h2>
        <p class="empty-description">
          {{ selectedStatus !== null ? "Boshqa filtrlarni tanlab ko'ring." : "Buyurtma berganingizdan so'ng, to'lov ma'lumotlari va cheklaringiz shu yerda aks etadi." }}
        </p>
        <a routerLink="/orders" class="btn btn-primary mt-3">
          📦 Buyurtmalarga o‘tish
        </a>
      </div>

      <!-- Cards Grid -->
      <div class="payments-cards-grid" *ngIf="!isLoading && !hasError && filteredPayments.length > 0">
        <div 
          class="payment-card" 
          *ngFor="let p of paginatedPayments"
          (click)="viewDetails(p.id)"
        >
          <div class="card-top-row">
            <div class="id-wrap">
              <span class="pay-id">To‘lov #{{ p.id }}</span>
              <span class="order-link-pill" (click)="$event.stopPropagation()">
                <a [routerLink]="['/orders']" [queryParams]="{ orderId: p.orderId }">Buyurtma #{{ p.orderId }}</a>
              </span>
            </div>
            <app-payment-status-badge [status]="p.status"></app-payment-status-badge>
          </div>

          <div class="card-body">
            <!-- Amount -->
            <div class="amount-row">
              <span class="amount-num">{{ p.amount | number:'1.0-0' }}</span>
              <span class="amount-currency">so‘m</span>
            </div>

            <!-- Meta details -->
            <div class="meta-details-list">
              <div class="meta-line" *ngIf="isValidDate(p.createdAt)">
                <span class="meta-label">📅 Sana:</span>
                <span class="meta-val">{{ p.createdAt | date:'dd.MM.yyyy HH:mm' }}</span>
              </div>

              <div class="meta-line" *ngIf="p.branchName">
                <span class="meta-label">🏢 Filial:</span>
                <a 
                  *ngIf="p.branchId; else noBranchId"
                  [routerLink]="['/map']"
                  [queryParams]="{ branch: p.branchId }"
                  class="meta-val branch-map-link"
                  title="Xaritada ko‘rish"
                  (click)="$event.stopPropagation()"
                >
                  {{ p.branchName }} 📍
                </a>
                <ng-template #noBranchId>
                  <span class="meta-val">{{ p.branchName }}</span>
                </ng-template>
              </div>

              <div class="meta-line">
                <span class="meta-label">💳 To‘lov usuli:</span>
                <span class="meta-val">
                  {{ isPaidAtBranch(p) ? '🏬 Filialda (naqd yoki karta)' : p.paymentMethod === 'Cash' ? '💵 Naqd (pulni kuryerga topshirasiz)' : '💳 Karta orqali o‘tkazma' }}
                </span>
              </div>

              <div class="meta-line" *ngIf="p.paymentMethod !== 'Cash'">
                <span class="meta-label">🧾 Chek:</span>
                <span class="receipt-status-tag" [class.has-receipt]="!!p.chekUrl">
                  {{ p.chekUrl ? 'Yuklangan ✓' : 'Yuklanmagan' }}
                </span>
              </div>

              <div class="rejection-box" *ngIf="p.status === PaymentStatus.Failed && p.rejectionReason">
                <span class="rejection-icon">⚠️</span>
                <span class="rejection-text">Rad etilish sababi: {{ p.rejectionReason }}</span>
              </div>
            </div>
          </div>

          <div class="card-footer" (click)="$event.stopPropagation()">
            <button class="btn btn-outline-primary details-btn" (click)="viewDetails(p.id)">
              Batafsil ko‘rish &rarr;
            </button>
          </div>
        </div>
      </div>

      <!-- Pagination Controls -->
      <div class="load-more-section" *ngIf="!isLoading && !hasError && totalPages > 1">
        <div class="page-info-text">
          Sahifa {{ currentPage }} / {{ totalPages }} · Jami {{ totalCount }} ta to‘lov
        </div>
        <div class="load-more-actions" style="display: flex; gap: 0.65rem;">
          <button
            type="button"
            class="btn btn-secondary load-more-btn"
            [disabled]="!hasPreviousPage || isLoading"
            (click)="goToPage(currentPage - 1)"
          >
            &larr; Oldingi
          </button>
          <button
            type="button"
            class="btn btn-secondary load-more-btn"
            [disabled]="!hasNextPage || isLoading"
            (click)="goToPage(currentPage + 1)"
          >
            Keyingi &rarr;
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .customer-payments-wrapper {
      max-width: 1100px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3.5rem;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.5rem;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .breadcrumb-nav {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      color: #64748b;
      margin-bottom: 0.5rem;
    }
    .breadcrumb-link {
      color: #4f46e5;
      text-decoration: none;
      font-weight: 500;
    }
    .breadcrumb-link:hover { text-decoration: underline; }
    .breadcrumb-sep { color: #94a3b8; }
    .breadcrumb-current { color: #64748b; }

    .page-title {
      font-size: 1.85rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin: 0 0 0.25rem;
    }
    .page-subtitle {
      color: #64748b;
      font-size: 0.925rem;
      margin: 0;
    }

    .orders-link-btn {
      font-weight: 600;
      font-size: 0.875rem;
      border-radius: 8px;
      padding: 0.5rem 1rem;
    }

    /* Filter Chips */
    .filter-chips-row {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-bottom: 1.5rem;
      overflow-x: auto;
      padding-bottom: 0.5rem;
    }
    .chip-btn {
      padding: 0.45rem 0.9rem;
      border-radius: 9999px;
      font-size: 0.825rem;
      font-weight: 700;
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #e2e8f0;
      cursor: pointer;
      transition: all 0.2s ease;
      white-space: nowrap;
    }
    .chip-btn:hover {
      background: #e2e8f0;
      color: #0f172a;
    }
    .chip-btn.active {
      background: #4f46e5;
      color: #ffffff;
      border-color: #4f46e5;
      box-shadow: 0 2px 8px rgba(79, 70, 229, 0.25);
    }

    /* Cards Grid */
    .payments-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1.25rem;
      margin-bottom: 2rem;
    }
    .payment-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      cursor: pointer;
      transition: all 0.2s ease;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .payment-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
      border-color: #cbd5e1;
    }

    .card-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
      gap: 0.5rem;
    }
    .id-wrap {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .pay-id {
      font-weight: 800;
      font-size: 0.95rem;
      color: #0f172a;
    }
    .order-link-pill a {
      font-size: 0.775rem;
      font-weight: 700;
      color: #4f46e5;
      background: #eef2ff;
      padding: 0.2rem 0.5rem;
      border-radius: 6px;
      text-decoration: none;
    }
    .order-link-pill a:hover {
      text-decoration: underline;
    }

    .amount-row {
      margin-bottom: 1rem;
    }
    .amount-num {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
    }
    .amount-currency {
      font-size: 0.85rem;
      color: #64748b;
      margin-left: 0.35rem;
      font-weight: 600;
    }

    .meta-details-list {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      font-size: 0.825rem;
      border-top: 1px dashed #e2e8f0;
      padding-top: 0.75rem;
      margin-bottom: 1.25rem;
    }
    .meta-line {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .meta-label {
      color: #64748b;
    }
    .meta-val {
      font-weight: 600;
      color: #1e293b;
    }
    .branch-map-link {
      color: #4f46e5;
      text-decoration: none;
      transition: all 0.2s ease;
    }
    .branch-map-link:hover {
      text-decoration: underline;
      color: #4338ca;
    }
    .receipt-status-tag {
      font-size: 0.75rem;
      font-weight: 700;
      color: #94a3b8;
    }
    .receipt-status-tag.has-receipt {
      color: #16a34a;
    }

    .rejection-box {
      margin-top: 0.4rem;
      background: #fee2e2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 0.5rem 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.775rem;
      color: #991b1b;
      font-weight: 600;
    }

    .card-footer {
      border-top: 1px solid #f1f5f9;
      padding-top: 0.85rem;
    }
    .btn-outline-primary {
      width: 100%;
      border: 1px solid #4f46e5;
      color: #4f46e5;
      background: transparent;
      padding: 0.5rem 1rem;
      font-size: 0.825rem;
      font-weight: 700;
      border-radius: 8px;
      transition: all 0.2s ease;
      cursor: pointer;
    }
    .btn-outline-primary:hover {
      background: #4f46e5;
      color: #ffffff;
    }

    /* Empty and Error states */
    .empty-state-card, .error-container {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 3.5rem 1.5rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .empty-icon, .error-icon {
      font-size: 3.5rem;
    }
    .empty-title, .error-title {
      font-size: 1.35rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }
    .empty-description, .error-message {
      color: #64748b;
      font-size: 0.95rem;
      max-width: 440px;
      margin: 0;
    }

    /* Skeleton Loading */
    .loading-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1.25rem;
    }
    .skeleton-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .sk-header {
      height: 24px;
      background: #f1f5f9;
      border-radius: 6px;
    }
    .sk-line {
      height: 18px;
      background: #f1f5f9;
      border-radius: 4px;
    }
    .sk-line.w-75 { width: 75%; }
    .sk-footer {
      height: 36px;
      background: #f1f5f9;
      border-radius: 8px;
      margin-top: 0.5rem;
    }

    /* Load more section */
    .load-more-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    .page-info-text {
      font-size: 0.85rem;
      color: #64748b;
    }
    .load-more-btn {
      padding: 0.6rem 1.5rem;
      font-weight: 700;
      font-size: 0.875rem;
      border-radius: 8px;
    }

    /* Dark Mode */
    :host-context(body.dark-theme) .page-title { color: var(--text-main); }
    :host-context(body.dark-theme) .page-subtitle { color: var(--text-muted); }
    :host-context(body.dark-theme) .chip-btn {
      background: var(--bg-card);
      border-color: var(--border);
      color: var(--text-muted);
    }
    :host-context(body.dark-theme) .chip-btn.active {
      background: var(--primary);
      color: #ffffff;
      border-color: #4f46e5;
    }
    :host-context(body.dark-theme) .payment-card,
    :host-context(body.dark-theme) .empty-state-card {
      background: var(--bg-card);
      border-color: var(--border);
    }
    :host-context(body.dark-theme) .pay-id,
    :host-context(body.dark-theme) .amount-num,
    :host-context(body.dark-theme) .meta-val,
    :host-context(body.dark-theme) .empty-title {
      color: var(--text-main);
    }
    :host-context(body.dark-theme) .meta-details-list {
      border-top-color: var(--border);
    }
    :host-context(body.dark-theme) .card-footer {
      border-top-color: var(--border);
    }
    :host-context(body.dark-theme) .order-link-pill a {
      background: var(--primary-light);
      color: var(--primary-text);
    }
    :host-context(body.dark-theme) .rejection-box {
      background: rgba(239, 68, 68, 0.15);
      border-color: rgba(239, 68, 68, 0.35);
      color: var(--danger-text);
    }
  `]
})
export class CustomerPaymentsListComponent implements OnInit {
  private paymentService = inject(PaymentService);
  public authState = inject(AuthStateService);
  private router = inject(Router);

  public PaymentStatus = PaymentStatus;
  public Math = Math;
  isValidDate = isValidDisplayDate;
  isPaidAtBranch = isPaidAtBranch;

  allPayments: PaymentListItem[] = [];
  filteredPayments: PaymentListItem[] = [];
  paginatedPayments: PaymentListItem[] = [];

  isLoading = false;
  hasError = false;

  selectedStatus: PaymentStatus | null = null;
  pageSize = 6;
  currentPage = 1;
  totalCount = 0;
  totalPages = 1;
  hasPreviousPage = false;
  hasNextPage = false;
  statusCounts = { all: 0, pending: 0, completed: 0, failed: 0 };

  ngOnInit(): void {
    this.loadStatusCounts();
    this.loadPayments();
  }

  private loadStatusCounts(): void {
    const countFor = (st?: PaymentStatus) =>
      this.paymentService.getPaymentsByUserId(1, 1, st !== undefined ? { filters: { status: PaymentStatus[st] } } : {}).pipe(
        map(r => r?.totalCount || 0),
        catchError(() => of(0))
      );

    forkJoin({
      all: countFor(undefined),
      pending: countFor(PaymentStatus.Pending),
      completed: countFor(PaymentStatus.Completed),
      failed: countFor(PaymentStatus.Failed)
    }).subscribe(counts => {
      this.statusCounts = counts;
    });
  }

  loadPayments(page: number = this.currentPage): void {
    this.isLoading = true;
    this.hasError = false;

    const extra = this.selectedStatus !== null
      ? { filters: { status: PaymentStatus[this.selectedStatus] } }
      : {};

    this.paymentService.getPaymentsByUserId(page, this.pageSize, extra).subscribe({
      next: (res) => {
        this.allPayments = (res.items || []).map(p => ({
          id: p.id,
          orderId: p.orderId,
          amount: p.amount,
          status: p.status,
          createdAt: p.createdAt,
          paymentMethod: p.paymentMethod,
          chekUrl: p.chekUrl,
          transactionNote: p.transactionNote,
          branchName: (p as any).branchName,
          confirmedAt: p.confirmedAt,
          confirmedByUserId: p.confirmedByUserId,
          rejectionReason: p.rejectionReason
        }));
        this.currentPage = res.pageNumber || page;
        this.totalCount = res.totalCount || this.allPayments.length;
        this.totalPages = res.totalPages || 1;
        this.hasPreviousPage = res.hasPreviousPage ?? this.currentPage > 1;
        this.hasNextPage = res.hasNextPage ?? this.currentPage < this.totalPages;
        this.filteredPayments = [...this.allPayments];
        this.paginatedPayments = this.filteredPayments;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.hasError = true;
      }
    });
  }

  setStatusFilter(status: PaymentStatus | null): void {
    this.selectedStatus = status;
    this.currentPage = 1;
    this.loadPayments(1);
  }

  applyFilter(): void {
    this.filteredPayments = [...this.allPayments];
    this.paginatedPayments = this.filteredPayments;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || this.isLoading) return;
    this.loadPayments(page);
  }

  getCountByStatus(status: PaymentStatus): number {
    if (status === PaymentStatus.Pending) return this.statusCounts.pending;
    if (status === PaymentStatus.Completed) return this.statusCounts.completed;
    if (status === PaymentStatus.Failed) return this.statusCounts.failed;
    return this.statusCounts.all;
  }

  viewDetails(paymentId: number): void {
    this.router.navigate(['/payments', paymentId]);
  }
}
