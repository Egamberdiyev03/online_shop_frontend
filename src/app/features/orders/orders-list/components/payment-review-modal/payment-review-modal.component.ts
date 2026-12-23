import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PaymentStatusBadgeComponent } from '../../../../../shared/components/payment-status-badge/payment-status-badge.component';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Admin: to'lovni tekshirish oynasi. */
@Component({
  selector: 'app-payment-review-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, LineIconComponent, PaymentStatusBadgeComponent],
  templateUrl: './payment-review-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './payment-review-modal.component.css']
})
export class PaymentReviewModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;

  get methodLabel(): string {
    const method = this.vm.adminReviewPayment?.paymentMethod ?? '';
    return { CardTransfer: 'Karta orqali', Cash: 'Naqd pul' }[method] ?? method;
  }
}
