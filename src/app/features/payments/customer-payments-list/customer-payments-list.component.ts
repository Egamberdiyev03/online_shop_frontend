import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { isPaidAtBranch } from '../../../core/utils/pickup.utils';
import { PaymentService } from '../../../core/services/payment.service';
import { PaymentListItem, PaymentStatus, isValidDisplayDate } from '../../../core/models/payment.model';
import { PaymentStatusBadgeComponent } from '../../../shared/components/payment-status-badge/payment-status-badge.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { LineIconComponent, LineIconName } from '../../../shared/icons/line-icon.component';

@Component({
  selector: 'app-customer-payments-list',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink, PaymentStatusBadgeComponent, ErrorStateComponent, LineIconComponent],
  templateUrl: './customer-payments-list.component.html',
  styleUrl: './customer-payments-list.component.css'
})
export class CustomerPaymentsListComponent implements OnInit {
  private paymentService = inject(PaymentService);

  public PaymentStatus = PaymentStatus;
  isValidDate = isValidDisplayDate;

  readonly skeletonItems = [1, 2, 3, 4, 5];
  readonly chips = [
    { status: null, label: 'Barchasi', count: 'all' },
    { status: PaymentStatus.Pending, label: 'Kutilmoqda', count: 'pending' },
    { status: PaymentStatus.Completed, label: 'Tasdiqlangan', count: 'completed' },
    { status: PaymentStatus.Failed, label: 'Rad etilgan', count: 'failed' }
  ] as const;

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

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || this.isLoading) return;
    this.loadPayments(page);
  }

  methodLabel(payment: PaymentListItem): string {
    if (isPaidAtBranch(payment)) return 'Filialda';
    return payment.paymentMethod === 'Cash' ? 'Naqd' : 'Karta';
  }

  methodIcon(payment: PaymentListItem): LineIconName {
    if (isPaidAtBranch(payment)) return 'store';
    return payment.paymentMethod === 'Cash' ? 'cash' : 'card';
  }
}
