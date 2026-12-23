import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Order } from '../../../../../core/models/order.model';
import type { OrdersListComponent } from '../../orders-list.component';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** SuperAdmin: statusni qo'lda o'zgartirish paneli. */
@Component({
  selector: 'app-order-override-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, LineIconComponent],
  templateUrl: './order-override-panel.component.html',
  styleUrls: ['../orders-common.css', './order-override-panel.component.css']
})
export class OrderOverridePanelComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;
}
