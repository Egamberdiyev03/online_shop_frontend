import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageUrlPipe } from '../../../../../shared/pipes/image-url.pipe';
import type { OrdersListComponent } from '../../orders-list.component';

/** Kuryer ma'lumotlari oynasi. */
@Component({
  selector: 'app-curier-info-modal',
  standalone: true,
  imports: [CommonModule, ImageUrlPipe],
  templateUrl: './curier-info-modal.component.html',
  styleUrls: ['../orders-modal.css', './curier-info-modal.component.css']
})
export class CurierInfoModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
