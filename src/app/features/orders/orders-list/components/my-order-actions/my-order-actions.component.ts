import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order } from '../../../../../core/models/order.model';
import type { OrdersListComponent } from '../../orders-list.component';

/** Mijoz uchun buyurtma amallari. */
@Component({
  selector: 'app-my-order-actions',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './my-order-actions.component.html',
  styleUrls: ['../orders-common.css', './my-order-actions.component.css']
})
export class MyOrderActionsComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;
}
