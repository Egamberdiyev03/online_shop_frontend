import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmptyStateComponent } from '../../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../../shared/components/error-state/error-state.component';
import type { OrdersListComponent } from '../../orders-list.component';

/** Ro'yxatning xato va bo'sh holatlari. */
@Component({
  selector: 'app-orders-empty-states',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent, ErrorStateComponent],
  templateUrl: './orders-empty-states.component.html',
  styleUrls: ['./orders-empty-states.component.css']
})
export class OrdersEmptyStatesComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
