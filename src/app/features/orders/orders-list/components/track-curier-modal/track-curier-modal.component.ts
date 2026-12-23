import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { OrdersListComponent } from '../../orders-list.component';

/** Admin: kuryerni xaritada jonli kuzatish oynasi. */
@Component({
  selector: 'app-track-curier-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './track-curier-modal.component.html',
  styleUrls: ['../orders-modal.css', './track-curier-modal.component.css']
})
export class TrackCurierModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
