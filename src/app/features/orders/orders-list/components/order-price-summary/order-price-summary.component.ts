import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Order } from '../../../../../core/models/order.model';

/** Mahsulotlar, yetkazish va jami summa. */
@Component({
  selector: 'app-order-price-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-price-summary.component.html',
  styleUrls: ['../orders-common.css', './order-price-summary.component.css']
})
export class OrderPriceSummaryComponent {
  @Input({ required: true }) order!: Pick<Order, 'totalPrice' | 'distanceKm' | 'deliveryFee' | 'grandTotal'>;
}
