import { Component, EventEmitter, Input, Output } from '@angular/core';

/** "Yana ko'rsatish" tugmasi. */
@Component({
  selector: 'app-load-more',
  standalone: true,
  templateUrl: './load-more.component.html',
  styleUrls: ['./load-more.component.css']
})
export class LoadMoreComponent {
  @Input() shown = 0;
  @Input() total = 0;
  @Input() pageSize = 10;
  @Output() more = new EventEmitter<void>();
}
