import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { OrdersListComponent } from '../../orders-list.component';

/** Admin: to'lovni tekshirish oynasi. */
@Component({
  selector: 'app-payment-review-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payment-review-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './payment-review-modal.component.css']
})
export class PaymentReviewModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
