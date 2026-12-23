import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { OrdersListComponent } from '../../orders-list.component';

/** Admin: kuryer biriktirish / almashtirish oynasi. */
@Component({
  selector: 'app-assign-curier-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './assign-curier-modal.component.html',
  styleUrls: ['../orders-modal.css', './assign-curier-modal.component.css']
})
export class AssignCurierModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
