import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PaymentService } from '../../../core/services/payment.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PaymentDetails, PaymentStatus, isValidDisplayDate } from '../../../core/models/payment.model';
import { isPaidAtBranch } from '../../../core/utils/pickup.utils';
import { OrderStatus } from '../../../core/models/order.model';
import { PaymentStatusBadgeComponent } from '../../../shared/components/payment-status-badge/payment-status-badge.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LineIconComponent } from '../../../shared/icons/line-icon.component';
import { DialogDirective } from '../../../shared/directives/dialog.directive';
import { OrderItemsTableComponent } from '../../orders/orders-list/components/order-items-table/order-items-table.component';
import { OrderPriceSummaryComponent } from '../../orders/orders-list/components/order-price-summary/order-price-summary.component';
import { PickupTextPipe } from '../../../shared/pipes/pickup-text.pipe';

@Component({
  selector: 'app-payment-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    PaymentStatusBadgeComponent,
    StatusBadgeComponent,
    SkeletonComponent,
    EmptyStateComponent,
    LineIconComponent,
    DialogDirective,
    OrderItemsTableComponent,
    OrderPriceSummaryComponent,
    PickupTextPipe
  ],
  templateUrl: './payment-detail.component.html',
  styleUrls: ['../../orders/orders-list/components/orders-modal.css', './payment-detail.component.css']
})
export class PaymentDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private paymentService = inject(PaymentService);
  public authState = inject(AuthStateService);
  private notification = inject(NotificationService);

  public PaymentStatus = PaymentStatus;
  isValidDate = isValidDisplayDate;

  paymentId = 0;
  payment: PaymentDetails | null = null;
  isLoading = false;
  isAdminView = false;

  // Modals & Actions
  showImageModal = false;
  showConfirmModal = false;
  showRejectModal = false;
  isActionSubmitting = false;

  rejectionReasonText = '';
  rejectionErrorText = '';

  // Customer Receipt Upload
  selectedFile: File | null = null;
  fileError = '';
  isUploadingReceipt = false;

  ngOnInit(): void {
    // Determine admin or customer view based on current URL or role
    this.isAdminView = this.router.url.startsWith('/admin') || this.authState.isAdminRole();

    this.route.paramMap.subscribe(params => {
      const idParam = params.get('id');
      if (idParam) {
        this.paymentId = Number(idParam);
        this.loadDetails();
      }
    });
  }

  loadDetails(): void {
    this.isLoading = true;
    this.paymentService.getPaymentById(this.paymentId).subscribe({
      next: (res) => {
        this.payment = res;
        this.isLoading = false;
      },
      error: () => {
        this.payment = null;
        this.isLoading = false;
      }
    });
  }

  goBack(): void {
    if (this.isAdminView) {
      this.router.navigate(['/admin/payments']);
    } else {
      this.router.navigate(['/payments']);
    }
  }

  /** Buyurtma manzilini takrorlaydigan avtomatik izoh ko'rsatilmaydi */
  get visibleNote(): string {
    const note = this.payment?.transactionNote?.trim() || '';
    const address = this.payment?.order?.deliveryAddress?.trim();
    return address && note === `Manzil: ${address}` ? '' : note;
  }

  /** Olib ketish: pul filialda to'lanadi, kuryer qatnashmaydi */
  get paidAtBranch(): boolean {
    return isPaidAtBranch(this.payment, this.payment?.order);
  }

  get branchDetails(): string {
    const branch = this.payment?.branch;
    return [branch?.companyName, branch?.address].filter(Boolean).join(' · ');
  }

  get canUploadReceipt(): boolean {
    const payment = this.payment;
    if (this.isAdminView || payment?.status !== PaymentStatus.Pending) return false;
    const orderStatus = payment.order?.status;
    return orderStatus !== OrderStatus.Shipped && orderStatus !== OrderStatus.Delivered && orderStatus !== OrderStatus.Cancelled;
  }

  getPaymentMethodText(method?: string): string {
    if (this.paidAtBranch) return 'Filialda to‘lash (naqd yoki karta)';
    if (!method) return 'Karta orqali o‘tkazma';
    if (method.toLowerCase().includes('cash')) return 'Naqd to‘lov';
    if (method.toLowerCase().includes('card')) return 'Karta orqali o‘tkazma';
    return method;
  }

  isPdfReceipt(url?: string): boolean {
    if (!url) return false;
    return url.toLowerCase().endsWith('.pdf');
  }

  getFullImageUrl(path?: string): string {
    return this.paymentService.getFullImageUrl(path);
  }

  openImageModal(): void {
    this.showImageModal = true;
  }

  closeImageModal(): void {
    this.showImageModal = false;
  }

  // Admin Confirm
  openConfirmModal(): void {
    this.showConfirmModal = true;
  }

  closeConfirmModal(): void {
    this.showConfirmModal = false;
  }

  executeConfirm(): void {
    if (!this.payment) return;
    this.isActionSubmitting = true;

    this.paymentService.confirm(this.payment.id).subscribe({
      next: () => {
        this.isActionSubmitting = false;
        this.closeConfirmModal();
        this.notification.success(`To‘lov #${this.paymentId} muvaffaqiyatli tasdiqlandi.`);
        this.loadDetails();
      },
      error: (err) => {
        this.isActionSubmitting = false;
        this.notification.error(err?.error?.message || err?.message || 'To‘lovni tasdiqlashda xatolik yuz berdi.');
      }
    });
  }

  // Admin Reject
  openRejectModal(): void {
    this.rejectionReasonText = '';
    this.rejectionErrorText = '';
    this.showRejectModal = true;
  }

  closeRejectModal(): void {
    this.showRejectModal = false;
    this.rejectionReasonText = '';
    this.rejectionErrorText = '';
  }

  executeReject(): void {
    if (!this.payment) return;

    if (!this.rejectionReasonText || !this.rejectionReasonText.trim()) {
      this.rejectionErrorText = 'Iltimos, rad etish sababini kiriting.';
      return;
    }

    this.isActionSubmitting = true;
    const reason = this.rejectionReasonText.trim();

    this.paymentService.reject(this.payment.id, reason).subscribe({
      next: () => {
        this.isActionSubmitting = false;
        this.closeRejectModal();
        this.notification.success(`To‘lov #${this.paymentId} rad etildi.`);
        this.loadDetails();
      },
      error: (err) => {
        this.isActionSubmitting = false;
        this.notification.error(err?.error?.message || err?.message || 'To‘lovni rad etishda xatolik yuz berdi.');
      }
    });
  }

  // Customer Receipt Upload
  onFileSelected(event: any): void {
    this.fileError = '';
    const file = event.target?.files?.[0];
    if (!file) return;

    // Validate size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      this.fileError = 'Fayl hajmi 5MB dan oshmasligi kerak!';
      this.selectedFile = null;
      return;
    }

    // Validate extension
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.pdf'];
    if (!allowed.includes(ext)) {
      this.fileError = 'Faqat .jpg, .jpeg, .png yoki .pdf formatdagi fayllar qabul qilinadi!';
      this.selectedFile = null;
      return;
    }

    this.selectedFile = file;
  }

  submitCustomerReceipt(): void {
    if (!this.selectedFile || !this.payment) return;
    this.isUploadingReceipt = true;

    this.paymentService.uploadReceipt(this.selectedFile).subscribe({
      next: (chekUrl) => {
        // Now re-submit or link payment with receipt
        this.paymentService.createPayment({
          orderId: this.payment!.orderId,
          paymentMethod: this.payment!.paymentMethod || 'CardTransfer',
          chekUrl: chekUrl,
          transactionNote: this.payment!.transactionNote
        }).subscribe({
          next: () => {
            this.isUploadingReceipt = false;
            this.selectedFile = null;
            this.notification.success('To‘lov cheki muvaffaqiyatli yuklandi!');
            this.loadDetails();
          },
          error: (err) => {
            this.isUploadingReceipt = false;
            this.notification.error(err?.error?.message || 'Chekni saqlashda xatolik yuz berdi.');
          }
        });
      },
      error: (err) => {
        this.isUploadingReceipt = false;
        this.notification.error(err?.error?.message || 'Chek faylini yuklashda xatolik yuz berdi.');
      }
    });
  }
}
