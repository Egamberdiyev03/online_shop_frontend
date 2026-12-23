import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Mijoz: to'lov qilish va chek yuklash oynasi. */
@Component({
  selector: 'app-pay-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, LineIconComponent],
  templateUrl: './pay-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './pay-modal.component.css']
})
export class PayModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
