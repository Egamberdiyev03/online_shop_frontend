import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order } from '../../../../../core/models/order.model';
import type { OrdersListComponent } from '../../orders-list.component';

/** Admin / filial xodimi uchun buyurtma amallari. */
@Component({
  selector: 'app-staff-order-actions',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './staff-order-actions.component.html',
  styleUrls: ['../orders-common.css', './staff-order-actions.component.css']
})
export class StaffOrderActionsComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;
}
