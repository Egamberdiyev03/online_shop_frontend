import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { LineIconComponent } from '../../../icons/line-icon.component';

export interface LowStockItemDto {
  id: number;
  name: string;
  categoryName?: string;
  quantity: number;
  branchName?: string;
  price?: number;
}

@Component({
  selector: 'app-low-stock-widget',
  standalone: true,
  imports: [CommonModule, RouterModule, LineIconComponent],
  template: `
    <div class="low-stock-card">
      <div class="widget-header">
        <div class="header-title-box">
          <div class="alert-icon-box"><app-line-icon name="alert" size="1.1em" /></div>
          <div>
            <h3 class="widget-title">Kam Qolgan Mahsulotlar</h3>
            <p class="widget-subtitle">Zudlik bilan to'ldirish tavsiya etiladigan tovarlar</p>
          </div>
        </div>
        <span *ngIf="displayItems.length > 0" class="count-badge">{{ displayItems.length }} ta tovar</span>
      </div>

      <div class="items-list">
        <div *ngFor="let item of displayItems" class="item-row">
          <div class="item-info">
            <span class="item-icon"><app-line-icon name="box" size="1.1em" /></span>
            <div class="item-names">
              <a [routerLink]="['/products', item.id]" class="product-name-link" title="Mahsulotni ko'rish">
                {{ item.name }}
              </a>
              <span class="product-meta">
                {{ getMeta(item) }}
              </span>
            </div>
          </div>

          <div class="item-stock-box">
            <span class="stock-alert-pill" [class.zero-stock]="item.quantity <= 0">
              <span class="pulse-dot"></span>
              {{ item.quantity > 0 ? (item.quantity + ' dona qoldi') : 'Tugagan (0)' }}
            </span>
          </div>
        </div>

        <div *ngIf="state === 'loading'" class="empty-low-stock" role="status">
          <p>Yuklanmoqda...</p>
        </div>
        <div *ngIf="state === 'error'" class="empty-low-stock" role="alert">
          <p>Mahsulotlarni yuklab bo'lmadi</p>
        </div>
        <div *ngIf="state === 'ready' && displayItems.length === 0" class="empty-low-stock">
          <span class="check-icon"><app-line-icon name="check" size="1.1em" /></span>
          <p>Hozirda barcha mahsulotlar yetarli miqdorda mavjud!</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .low-stock-card {
      background: #ffffff;
      border: 1px solid #fee2e2;
      border-radius: 18px;
      padding: 1.25rem 1.5rem;
      box-shadow: 0 2px 10px rgba(239, 68, 68, 0.05);
      transition: all 0.3s ease;
      display: flex;
      flex-direction: column;
    }

    .low-stock-card:hover {
      box-shadow: 0 6px 18px rgba(239, 68, 68, 0.1);
      border-color: #fca5a5;
    }

    .widget-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 0.85rem;
      border-bottom: 1px solid #fee2e2;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .header-title-box {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .alert-icon-box {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      flex-shrink: 0;
    }

    .widget-title {
      font-size: 0.95rem;
      font-weight: 800;
      color: #991b1b;
      margin: 0;
      line-height: 1.2;
    }

    .widget-subtitle {
      font-size: 0.775rem;
      color: #64748b;
      margin: 0.2rem 0 0;
    }

    .count-badge {
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.65rem;
      border-radius: 9999px;
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    .items-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      margin-top: 0.85rem;
    }

    .item-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.65rem 0.75rem;
      border-radius: 12px;
      background: #fff5f5;
      border: 1px solid #fee2e2;
      transition: all 0.2s ease;
      gap: 0.75rem;
    }

    .item-row:hover {
      background: #fee2e2;
      transform: translateX(3px);
    }

    .item-info {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-width: 0;
      flex: 1;
    }

    .item-icon {
      font-size: 1.2rem;
      flex-shrink: 0;
    }

    .item-names {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .product-name-link {
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e293b;
      text-decoration: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: color 0.2s;
    }

    .product-name-link:hover {
      color: #dc2626;
      text-decoration: underline;
    }

    .product-meta {
      font-size: 0.725rem;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-stock-box {
      flex-shrink: 0;
    }

    .stock-alert-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.75rem;
      font-weight: 800;
      padding: 0.25rem 0.65rem;
      border-radius: 8px;
      background: #ffffff;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    .stock-alert-pill.zero-stock {
      background: #450a0a;
      color: #fecaca;
      border-color: #991b1b;
    }

    .pulse-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ef4444;
      box-shadow: 0 0 0 rgba(239, 68, 68, 0.7);
      animation: alertPulse 1.6s infinite;
    }

    @keyframes alertPulse {
      0% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7);
      }
      70% {
        transform: scale(1);
        box-shadow: 0 0 0 6px rgba(239, 68, 68, 0);
      }
      100% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
      }
    }

    .empty-low-stock {
      padding: 1.5rem 1rem;
      text-align: center;
      color: #16a34a;
      font-size: 0.85rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.35rem;
    }

    .check-icon {
      font-size: 1.75rem;
    }

    /* Dark Mode */
    :host-context(body.dark-theme) .low-stock-card,
    :host-context(.dark-theme) .low-stock-card {
      background: #181622;
      border-color: #45151f;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    }

    :host-context(body.dark-theme) .widget-header,
    :host-context(.dark-theme) .widget-header {
      border-bottom-color: #3b141e;
    }

    :host-context(body.dark-theme) .widget-title,
    :host-context(.dark-theme) .widget-title {
      color: #f87171;
    }

    :host-context(body.dark-theme) .alert-icon-box,
    :host-context(.dark-theme) .alert-icon-box {
      background: #3b141e;
      border-color: #5c1d28;
    }

    :host-context(body.dark-theme) .count-badge,
    :host-context(.dark-theme) .count-badge {
      background: #3b141e;
      color: var(--danger-text);
      border-color: #5c1d28;
    }

    :host-context(body.dark-theme) .item-row,
    :host-context(.dark-theme) .item-row {
      background: #24141e;
      border-color: #3f1823;
    }

    :host-context(body.dark-theme) .item-row:hover,
    :host-context(.dark-theme) .item-row:hover {
      background: #341824;
    }

    :host-context(body.dark-theme) .product-name-link,
    :host-context(.dark-theme) .product-name-link {
      color: var(--text-main);
    }

    :host-context(body.dark-theme) .stock-alert-pill,
    :host-context(.dark-theme) .stock-alert-pill {
      background: #181622;
      color: var(--danger-text);
      border-color: #5c1d28;
    }
  `]
})
export class LowStockWidgetComponent {
  @Input() items: LowStockItemDto[] = [];
  /** Yuklanib bo'lmasdan turib "hammasi yetarli" deb ko'rsatmaslik uchun */
  @Input() state: 'loading' | 'ready' | 'error' = 'ready';

  get displayItems(): LowStockItemDto[] {
    return (this.items || []).slice(0, 5);
  }

  getMeta(item: LowStockItemDto): string {
    return [item.categoryName, item.branchName].filter(Boolean).join(' • ');
  }
}
