import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Buyurtmani bekor qilishni tasdiqlash oynasi. */
@Component({
  selector: 'app-cancel-order-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, LineIconComponent],
  templateUrl: './cancel-order-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './cancel-order-modal.component.css']
})
export class CancelOrderModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
