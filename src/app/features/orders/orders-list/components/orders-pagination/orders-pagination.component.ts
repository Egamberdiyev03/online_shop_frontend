import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Server tomondagi sahifalash paneli. */
@Component({
  selector: 'app-orders-pagination',
  standalone: true,
  imports: [CommonModule, LineIconComponent],
  templateUrl: './orders-pagination.component.html',
  styleUrls: ['./orders-pagination.component.css']
})
export class OrdersPaginationComponent {
  @Input() totalItems = 0;
  @Input() totalPages = 1;
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() hasPreviousPage = false;
  @Input() hasNextPage = false;
  @Input() visiblePages: number[] = [];
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();
  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();
}
