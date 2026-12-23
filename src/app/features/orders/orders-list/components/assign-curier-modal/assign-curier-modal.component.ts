import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SkeletonComponent } from '../../../../../shared/components/skeleton/skeleton.component';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Admin: kuryer biriktirish / almashtirish oynasi. */
@Component({
  selector: 'app-assign-curier-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, LineIconComponent, SkeletonComponent],
  templateUrl: './assign-curier-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './assign-curier-modal.component.css']
})
export class AssignCurierModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
