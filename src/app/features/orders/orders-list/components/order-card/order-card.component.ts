import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order, OrderStatus } from '../../../../../core/models/order.model';
import { isPickupOrder } from '../../../../../core/utils/pickup.utils';
import { StatusBadgeComponent } from '../../../../../shared/components/status-badge/status-badge.component';
import { OrderItemsTableComponent } from '../order-items-table/order-items-table.component';
import { OrderPriceSummaryComponent } from '../order-price-summary/order-price-summary.component';
import { OrderOverridePanelComponent } from '../order-override-panel/order-override-panel.component';
import { StaffOrderActionsComponent } from '../staff-order-actions/staff-order-actions.component';
import { MyOrderActionsComponent } from '../my-order-actions/my-order-actions.component';
import type { OrdersListComponent } from '../../orders-list.component';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';
import { OrderPaymentStatusComponent } from '../order-payment-status/order-payment-status.component';
import { OrderProgressComponent } from '../order-progress/order-progress.component';
import { PickupTextPipe } from '../../../../../shared/pipes/pickup-text.pipe';

/** To'liq buyurtma kartasi (mijozning faol buyurtmalari va admin ro'yxati). */
@Component({
  selector: 'app-order-card',
  standalone: true,
  imports: [CommonModule, RouterModule, StatusBadgeComponent, OrderItemsTableComponent, OrderPriceSummaryComponent, OrderOverridePanelComponent, StaffOrderActionsComponent, MyOrderActionsComponent, LineIconComponent, OrderPaymentStatusComponent, OrderProgressComponent, PickupTextPipe],
  templateUrl: './order-card.component.html',
  styleUrls: ['../orders-common.css', './order-card.component.css']
})
export class OrderCardComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;

  get staffView(): boolean {
    return this.vm.viewMode === 'all';
  }

  /** Yetkaziladigan buyurtma, lekin kuryer hali biriktirilmagan */
  get awaitingCurier(): boolean {
    const { status } = this.order;
    return !this.order.curier && !isPickupOrder(this.order)
      && (status === OrderStatus.Pending || status === OrderStatus.Confirmed);
  }

  get mismatchMessage(): string | null {
    return this.staffView ? this.vm.getPaymentMismatchMessage(this.order) : null;
  }
}
