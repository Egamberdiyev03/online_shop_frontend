import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order } from '../../../../../core/models/order.model';
import { StatusBadgeComponent } from '../../../../../shared/components/status-badge/status-badge.component';
import type { OrdersListComponent } from '../../orders-list.component';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';
import { OrderItemsTableComponent } from '../order-items-table/order-items-table.component';
import { OrderPaymentStatusComponent } from '../order-payment-status/order-payment-status.component';

/** Eski buyurtmaning ixcham, ochiladigan qatori. */
@Component({
  selector: 'app-past-order-row',
  standalone: true,
  imports: [CommonModule, RouterModule, StatusBadgeComponent, LineIconComponent, OrderItemsTableComponent, OrderPaymentStatusComponent],
  templateUrl: './past-order-row.component.html',
  styleUrls: ['../orders-common.css', './past-order-row.component.css']
})
export class PastOrderRowComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;

  get expanded(): boolean {
    return this.vm.expandedOrderIds.has(this.order.id);
  }
}
