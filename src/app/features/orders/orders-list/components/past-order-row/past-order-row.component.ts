import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order } from '../../../../../core/models/order.model';
import { StatusBadgeComponent } from '../../../../../shared/components/status-badge/status-badge.component';
import type { OrdersListComponent } from '../../orders-list.component';

/** Eski buyurtmaning ixcham, ochiladigan qatori. */
@Component({
  selector: 'app-past-order-row',
  standalone: true,
  imports: [CommonModule, RouterModule, StatusBadgeComponent],
  templateUrl: './past-order-row.component.html',
  styleUrls: ['../orders-common.css', './past-order-row.component.css']
})
export class PastOrderRowComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;
}
