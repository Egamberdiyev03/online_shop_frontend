import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Mijoz ko'rinishi: Faol / Eski tablari va eski buyurtmalar filtri. */
@Component({
  selector: 'app-my-orders-tabs',
  standalone: true,
  templateUrl: './my-orders-tabs.component.html',
  styleUrls: ['./my-orders-tabs.component.css']
})
export class MyOrdersTabsComponent {
  @Input() activeTab: 'active' | 'past' = 'active';
  @Input() activeCount = 0;
  @Input() pastCount = 0;
  @Input() deliveredCount = 0;
  @Input() cancelledCount = 0;
  @Input() pastFilter: 'all' | 'delivered' | 'cancelled' = 'all';
  @Output() tabChange = new EventEmitter<'active' | 'past'>();
  @Output() pastFilterChange = new EventEmitter<'all' | 'delivered' | 'cancelled'>();
}
