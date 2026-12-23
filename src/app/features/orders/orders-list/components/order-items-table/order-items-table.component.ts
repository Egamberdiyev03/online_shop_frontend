import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OrderItem } from '../../../../../core/models/order.model';

/** Buyurtma mahsulotlari jadvali. */
@Component({
  selector: 'app-order-items-table',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-items-table.component.html',
  styleUrls: ['../orders-common.css', './order-items-table.component.css']
})
export class OrderItemsTableComponent {
  @Input() items: Omit<OrderItem, 'orderId'>[] = [];
  /** Xodimlar uchun mahsulot ID si ham ko'rsatiladi */
  @Input() showIds = false;
}
