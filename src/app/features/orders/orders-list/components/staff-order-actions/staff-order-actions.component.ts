import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Order } from '../../../../../core/models/order.model';
import type { OrdersListComponent } from '../../orders-list.component';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Admin / filial xodimi uchun buyurtma amallari. */
@Component({
  selector: 'app-staff-order-actions',
  standalone: true,
  imports: [CommonModule, RouterModule, LineIconComponent],
  templateUrl: './staff-order-actions.component.html',
  styleUrls: ['../order-actions.css']
})
export class StaffOrderActionsComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
  @Input({ required: true }) order!: Order;

  /** Sahifa mantiqidagi yorliq emoji bilan boshlanadi; bu yerda o'rniga ikonka ishlatiladi */
  get paymentLabel(): string {
    return this.vm.getAdminPaymentBtnLabel(this.order).replace(/^\S+\s/, '');
  }
}
