import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { OrdersListComponent } from '../../orders-list.component';
import { DialogDirective } from '../../../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../../../shared/icons/line-icon.component';

/** Mahsulotga sharh qoldirish oynasi. */
@Component({
  selector: 'app-comment-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, LineIconComponent],
  templateUrl: './comment-modal.component.html',
  styleUrls: ['../orders-common.css', '../orders-modal.css', './comment-modal.component.css']
})
export class CommentModalComponent {
  @Input({ required: true }) vm!: OrdersListComponent;
}
