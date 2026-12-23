import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { OrdersListComponent } from '../../orders-list.component';

/** To'lov chekini kattalashtirib ko'rish oynasi. */
@Component({
  selector: 'app-receipt-viewer-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './receipt-viewer-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './receipt-viewer-modal.component.css']
})
export class ReceiptViewerModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
