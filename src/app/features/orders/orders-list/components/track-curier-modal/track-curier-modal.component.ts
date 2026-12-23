import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Admin: kuryerni xaritada jonli kuzatish oynasi. */
@Component({
  selector: 'app-track-curier-modal',
  standalone: true,
  imports: [CommonModule, DialogDirective, LineIconComponent],
  templateUrl: './track-curier-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './track-curier-modal.component.css']
})
export class TrackCurierModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
