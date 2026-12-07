import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CurierService } from '../../../core/services/curier.service';
import { PaymentService } from '../../../core/services/payment.service';
import { NotificationService } from '../../../core/services/notification.service';
import { CompanyService } from '../../../core/services/company.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CurierResponseDto, CurierCashSummaryDto, TransportTypeLabels } from '../../../core/models/curier.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { CashHandoverModalComponent } from '../../../shared/components/cash-handover-modal/cash-handover-modal.component';

interface CurierWithDebt extends CurierResponseDto {
  cashSummary?: CurierCashSummaryDto;
}

@Component({
  selector: 'app-admin-cash',
  standalone: true,
  imports: [CommonModule, FormsModule, CashHandoverModalComponent],
  templateUrl: './admin-cash.component.html',
  styleUrl: './admin-cash.component.css'
})
export class AdminCashComponent implements OnInit {
  private curierService = inject(CurierService);
  private paymentService = inject(PaymentService);
  private companyService = inject(CompanyService);
  private notification = inject(NotificationService);
  authState = inject(AuthStateService);

  curiers = signal<CurierWithDebt[]>([]);
  branches = signal<CompanyBranch[]>([]);
  selectedBranchFilter: number = 0;
  loading = signal(true);
  pageNumber = signal(1);
  pageSize = 12;
  totalCount = signal(0);
  totalPages = signal(1);
  hasPreviousPage = signal(false);
  hasNextPage = signal(false);

  // Modal
  modalOpen = signal(false);
  selectedCurier = signal<CurierWithDebt | null>(null);

  ngOnInit(): void {
    if (this.authState.isBranchManager() && this.authState.userBranchId()) {
      this.selectedBranchFilter = this.authState.userBranchId()!;
    }
    this.companyService.getAllBranches().subscribe(b => {
      if (this.authState.isBranchManager() && this.authState.userBranchId()) {
        this.branches.set(b.filter(br => br.id === this.authState.userBranchId()));
      } else {
        this.branches.set(b);
      }
    });
    this.loadData(1);
  }

  onBranchFilterChange(): void {
    this.loadData(1);
  }

  prevPage(): void {
    if (this.hasPreviousPage() && !this.loading()) {
      this.loadData(this.pageNumber() - 1);
    }
  }

  nextPage(): void {
    if (this.hasNextPage() && !this.loading()) {
      this.loadData(this.pageNumber() + 1);
    }
  }

  loadData(page: number = this.pageNumber()): void {
    this.loading.set(true);
    const branchId = Number(this.selectedBranchFilter) > 0
      ? Number(this.selectedBranchFilter)
      : (this.authState.isBranchManager() ? this.authState.userBranchId() : null);

    const filters: Record<string, string> = { IsActive: 'true' };
    if (branchId) {
      filters['CompanyBranchId'] = String(branchId);
    } else if (this.authState.isCompanyAdmin() && this.authState.userCompanyId()) {
      filters['CompanyId'] = String(this.authState.userCompanyId());
    }

    this.curierService.getAll({ pageNumber: page, pageSize: this.pageSize, filters }).subscribe({
      next: (res) => {
        const activeCuriers = (res.items || []).filter(c => c.isActive);
        this.pageNumber.set(res.pageNumber || page);
        this.totalCount.set(res.totalCount || activeCuriers.length);
        this.totalPages.set(res.totalPages || Math.ceil((res.totalCount || 0) / this.pageSize) || 1);
        this.hasPreviousPage.set(res.hasPreviousPage ?? (res.pageNumber || page) > 1);
        this.hasNextPage.set(res.hasNextPage ?? (res.pageNumber || page) < this.totalPages());
        this.loadCashSummaries(activeCuriers);
      },
      error: (err) => {
        this.notification.error(err?.error?.message || err?.message || 'Kuryerlar yuklanmadi');
        this.loading.set(false);
      }
    });
  }

  private loadCashSummaries(curiers: CurierResponseDto[]): void {
    if (curiers.length === 0) {
      this.curiers.set([]);
      this.loading.set(false);
      return;
    }

    let loaded = 0;
    const result: CurierWithDebt[] = [];
    const branchFilter = Number(this.selectedBranchFilter) > 0 ? Number(this.selectedBranchFilter) : undefined;

    curiers.forEach(c => {
      this.paymentService.getCurierCashSummary(c.id, branchFilter).subscribe({
        next: (summary) => {
          result.push({ ...c, cashSummary: summary });
          loaded++;
          if (loaded === curiers.length) {
            this.curiers.set(result.sort((a, b) => (b.cashSummary?.debt || 0) - (a.cashSummary?.debt || 0)));
            this.loading.set(false);
          }
        },
        error: () => {
          result.push({ ...c, cashSummary: { collected: 0, handedOver: 0, debt: 0 } });
          loaded++;
          if (loaded === curiers.length) {
            this.curiers.set(result);
            this.loading.set(false);
          }
        }
      });
    });
  }

  openModal(curier: CurierWithDebt): void {
    this.selectedCurier.set(curier);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.selectedCurier.set(null);
  }

  formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount) + ' so\'m';
  }

  getTransportLabel(type: number): string {
    return TransportTypeLabels[type] || '';
  }

  getInitials(name?: string): string {
    const trimmed = (name || '').trim();
    const parts = trimmed.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (trimmed.slice(0, 2) || 'K').toUpperCase();
  }

  getTotalCollected(): number {
    return this.curiers().reduce((sum, c) => sum + (c.cashSummary?.collected || 0), 0);
  }

  getTotalDebt(): number {
    return this.curiers().reduce((sum, c) => sum + (c.cashSummary?.debt || 0), 0);
  }
}
