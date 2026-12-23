import { Component, Input } from '@angular/core';
import { LineIconComponent, LineIconName } from '../../../shared/icons/line-icon.component';

/** Profil menyusi qatorining ichki ko'rinishi: ikonka, nom, izoh va o'q. <a> yoki <button> ichida ishlatiladi. */
@Component({
  selector: 'app-profile-row',
  standalone: true,
  imports: [LineIconComponent],
  template: `
    <span class="icon" [class]="'icon ' + tone"><app-line-icon [name]="icon" [size]="20" /></span>
    <span class="text">
      <span class="label">{{ label }}</span>
      <ng-content />
    </span>
    @if (value) {
      <span class="value" [class]="'value ' + valueTone">{{ value }}</span>
    }
    @if (arrow) {
      <app-line-icon class="arrow" name="chevronRight" />
    }
  `,
  styles: [`
    :host {
      display: flex;
      flex: 1;
      align-items: center;
      gap: var(--space-3);
      min-width: 0;
    }

    .icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: var(--radius-md);
      background: var(--primary-light);
      color: var(--primary-text);
    }

    .icon.success { background: var(--success-bg); color: var(--success-text); }
    .icon.warning { background: var(--warning-bg); color: var(--warning-text); }
    .icon.info { background: var(--info-bg); color: var(--info-text); }
    .icon.violet { background: var(--violet-bg); color: var(--violet-text); }

    .text { display: flex; flex: 1; flex-direction: column; gap: var(--space-1); min-width: 0; }
    .label { font-weight: var(--weight-medium); color: var(--text-main); }
    .value { font-size: var(--text-sm); color: var(--text-muted); text-align: right; }

    .value.warning,
    .value.danger,
    .value.success {
      padding: 2px var(--space-2);
      border-radius: var(--radius-full);
      font-size: var(--text-xs);
      font-weight: var(--weight-semibold);
    }

    .value.warning { background: var(--warning-bg); color: var(--warning-text); }
    .value.danger { background: var(--danger-bg); color: var(--danger-text); }
    .value.success { background: var(--success-bg); color: var(--success-text); }

    .arrow { color: var(--text-light); }
  `]
})
export class ProfileRowComponent {
  @Input({ required: true }) icon!: LineIconName;
  @Input({ required: true }) label!: string;
  @Input() value = '';
  @Input() tone: 'primary' | 'success' | 'warning' | 'info' | 'violet' = 'primary';
  @Input() valueTone: '' | 'success' | 'warning' | 'danger' = '';
  @Input() arrow = true;
}
