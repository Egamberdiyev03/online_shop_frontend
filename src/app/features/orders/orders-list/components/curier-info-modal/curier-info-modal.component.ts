import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageUrlPipe } from '../../../../../shared/pipes/image-url.pipe';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Kuryer ma'lumotlari oynasi. */
@Component({
  selector: 'app-curier-info-modal',
  standalone: true,
  imports: [CommonModule, ImageUrlPipe, DialogDirective, LineIconComponent],
  templateUrl: './curier-info-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './curier-info-modal.component.css']
})
export class CurierInfoModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
