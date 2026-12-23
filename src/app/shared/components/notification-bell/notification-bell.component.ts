import {
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { UserNotificationService } from '../../../core/services/user-notification.service';
import {
  NotificationDto,
  getNotificationIcon,
  formatNotificationTime
} from '../../../core/models/notification.model';

interface PanelPositionStyle {
  top: number | null;
  bottom: number | null;
  left: number;
  width: number;
  maxHeight: number;
}

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="notification-container">
      <!-- Qo'ng'iroqcha tugmasi -->
      <button
        #bellBtn
        type="button"
        class="bell-btn"
        [class.has-unread]="unreadCount() > 0"
        (click)="toggleDropdown($event)"
        [attr.aria-expanded]="isOpen()"
        [attr.aria-label]="unreadCount() > 0 ? 'Bildirishnomalar (' + unreadCount() + ' ta o‘qilmagan)' : 'Bildirishnomalar'"
        title="Bildirishnomalar"
      >
        <span class="bell-icon">🔔</span>
        <span *ngIf="unreadCount() > 0" class="badge">
          {{ unreadCount() > 99 ? '99+' : unreadCount() }}
        </span>
      </button>

      <!-- Dropdown oynasi -->
      <div
        #dropdownPanel
        *ngIf="isOpen()"
        [attr.popover]="supportsPopover ? 'manual' : null"
        class="dropdown-panel"
        [style.top.px]="panelStyle().top"
        [style.bottom.px]="panelStyle().bottom"
        [style.left.px]="panelStyle().left"
        [style.width.px]="panelStyle().width"
        [style.max-height.px]="panelStyle().maxHeight"
        (click)="$event.stopPropagation()"
      >
        <!-- Panel sarlavhasi -->
        <div class="panel-header">
          <div class="header-left">
            <h3 class="panel-title">Bildirishnomalar</h3>
            <span *ngIf="unreadCount() > 0" class="unread-pill">
              {{ unreadCount() }} yangi
            </span>
          </div>

          <button
            *ngIf="unreadCount() > 0"
            type="button"
            class="mark-all-btn"
            (click)="markAllAsRead()"
            title="Barchasini o'qilgan deb belgilash"
          >
            ✓ Hammasini o'qish
          </button>
        </div>

        <!-- Bildirishnomalar ro'yxati -->
        <div class="panel-body">
          <!-- Yuklanmoqda -->
          <div *ngIf="isLoading() && notifications().length === 0" class="empty-state">
            <span class="spinner"></span>
            <p>Yuklanmoqda...</p>
          </div>

          <!-- Bo'sh holat -->
          <div *ngIf="!isLoading() && notifications().length === 0" class="empty-state">
            <span class="empty-icon">📭</span>
            <p class="empty-title">Bildirishnomalar yo'q</p>
            <p class="empty-sub">Yangi xabarlar va buyurtma holatlari shu yerda ko'rinadi</p>
          </div>

          <!-- Ro'yxat elementlari -->
          <div
            *ngFor="let item of notifications()"
            class="notification-item"
            [class.unread]="!item.isRead"
            (click)="onItemClick(item)"
          >
            <div class="item-icon-wrapper" [attr.data-priority]="item.priority">
              <span class="item-icon">{{ getItemIcon(item.type) }}</span>
            </div>

            <div class="item-content">
              <div class="item-header-row">
                <span class="item-title">{{ item.title }}</span>
                <span class="item-time">{{ formatTime(item.createdAt) }}</span>
              </div>
              <p class="item-body">{{ item.body }}</p>
            </div>

            <span *ngIf="!item.isRead" class="unread-dot" title="O'qilmagan"></span>
          </div>
        </div>

        <!-- Panel pastki qismi (Status) -->
        <div class="panel-footer">
          <div class="connection-status">
            <span
              class="status-indicator"
              [class.online]="isConnected()"
              [class.offline]="!isConnected()"
            ></span>
            <span class="status-text">
              {{ isConnected() ? 'Jonli ulanish faol' : 'Ulanish kutilmoqda' }}
            </span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .notification-container {
      position: relative;
      display: inline-flex;
      align-items: center;
    }

    /* Qo'ng'iroqcha tugmasi */
    .bell-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--touch-target);
      height: var(--touch-target);
      border-radius: var(--radius-md, 8px);
      border: 1px solid var(--border, #e2e8f0);
      background: var(--bg-card, #ffffff);
      color: var(--text-main, #0f172a);
      cursor: pointer;
      font-size: 1.15rem;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .bell-btn:hover {
      background: var(--bg-subtle, #f1f5f9);
      border-color: var(--border-strong);
      transform: translateY(-1px);
    }

    .bell-btn:active {
      transform: translateY(0);
    }

    .bell-btn.has-unread .bell-icon {
      animation: bellWiggle 1.5s ease infinite alternate;
      transform-origin: top center;
    }

    @keyframes bellWiggle {
      0%, 80% { transform: rotate(0); }
      85% { transform: rotate(14deg); }
      90% { transform: rotate(-14deg); }
      95% { transform: rotate(8deg); }
      100% { transform: rotate(0); }
    }

    /* O'qilmaganlar nishoni (Badge) */
    .badge {
      position: absolute;
      top: -4px;
      right: -4px;
      min-width: 18px;
      height: 18px;
      padding: 0 4px;
      border-radius: 9px;
      background: var(--accent, #f43f5e);
      color: #ffffff;
      font-size: 0.6875rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 0 2px var(--bg-card, #ffffff);
      animation: popIn 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    @keyframes popIn {
      from { transform: scale(0); }
      to { transform: scale(1); }
    }

    /* Dropdown paneli (viewport chegara va zoom ga mos) */
    .dropdown-panel {
      position: fixed;
      inset: auto;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      width: 380px;
      max-width: calc(100dvw - 16px);
      background: var(--bg-card, #ffffff);
      color: var(--text-main, #0f172a);
      border: 1px solid var(--border, #e2e8f0);
      border-radius: var(--radius-lg, 14px);
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.05);
      box-sizing: border-box;
      z-index: 1200;
      overflow: hidden;
      animation: panelSlide 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes panelSlide {
      from {
        opacity: 0;
        transform: translateY(-8px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    /* Header */
    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      flex-shrink: 0;
      padding: 0.875rem 1rem;
      border-bottom: 1px solid var(--border, #e2e8f0);
      background: var(--bg-subtle, #f8fafc);
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-width: 0;
      flex: 1;
    }

    .panel-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: var(--text-main, #0f172a);
      margin: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }

    .unread-pill {
      font-size: 0.7rem;
      font-weight: 600;
      color: #ffffff;
      background: var(--primary, #4f46e5);
      padding: 0.15rem 0.45rem;
      border-radius: 10px;
      flex-shrink: 0;
    }

    .mark-all-btn {
      background: transparent;
      border: none;
      color: var(--primary, #4f46e5);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      flex-shrink: 0;
      transition: background 0.15s;
    }

    .mark-all-btn:hover {
      background: rgba(79, 70, 229, 0.1);
    }

    /* Body */
    .panel-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      scrollbar-gutter: stable;
      overscroll-behavior: contain;
    }

    /* Scrollbar */
    .panel-body::-webkit-scrollbar {
      width: 5px;
    }
    .panel-body::-webkit-scrollbar-thumb {
      background: #cbd5e1;
      border-radius: 4px;
    }

    /* Empty state */
    .empty-state {
      padding: 2.5rem 1.5rem;
      text-align: center;
      color: var(--text-muted, #64748b);
    }

    .empty-icon {
      font-size: 2.25rem;
      display: block;
      margin-bottom: 0.5rem;
    }

    .empty-title {
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--text-main, #0f172a);
      margin-bottom: 0.25rem;
    }

    .empty-sub {
      font-size: 0.775rem;
      margin: 0;
    }

    .spinner {
      display: inline-block;
      width: 20px;
      height: 20px;
      border: 2px solid var(--border, #e2e8f0);
      border-top-color: var(--primary, #4f46e5);
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
      margin-bottom: 0.5rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Item */
    .notification-item {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-bottom: 1px solid var(--border, #f1f5f9);
      cursor: pointer;
      transition: background 0.15s ease;
      position: relative;
    }

    .notification-item:hover {
      background: var(--bg-subtle, #f8fafc);
    }

    .notification-item.unread {
      background: rgba(79, 70, 229, 0.04);
    }

    .notification-item.unread:hover {
      background: rgba(79, 70, 229, 0.08);
    }

    .item-icon-wrapper {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--bg-subtle, #f1f5f9);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 1.1rem;
    }

    .item-content {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .item-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin-bottom: 0.2rem;
      min-width: 0;
    }

    .item-title {
      flex: 1;
      min-width: 0;
      font-size: 0.85rem;
      font-weight: 700;
      color: var(--text-main, #0f172a);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-time {
      font-size: 0.7rem;
      color: var(--text-light, #94a3b8);
      flex-shrink: 0;
    }

    .item-body {
      font-size: 0.775rem;
      color: var(--text-muted, #64748b);
      margin: 0;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .unread-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--primary, #4f46e5);
      flex-shrink: 0;
      margin-top: 0.5rem;
    }

    /* Footer */
    .panel-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
      padding: 0.5rem 1rem;
      border-top: 1px solid var(--border, #e2e8f0);
      background: var(--bg-subtle, #f8fafc);
      font-size: 0.725rem;
    }

    .connection-status {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      color: var(--text-muted, #64748b);
    }

    .status-indicator {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }

    .status-indicator.online {
      background: #10b981;
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2);
    }

    .status-indicator.offline {
      background: #94a3b8;
    }

    /* Dark Mode Overrides */
    :host-context(body.dark-theme) .bell-btn,
    :host-context(.dark-theme) .bell-btn {
      background: var(--bg-card);
      border-color: var(--border);
      color: var(--text-main);
    }
    :host-context(body.dark-theme) .bell-btn:hover,
    :host-context(.dark-theme) .bell-btn:hover {
      background: var(--bg-subtle);
    }
    :host-context(body.dark-theme) .dropdown-panel,
    :host-context(.dark-theme) .dropdown-panel {
      background: var(--bg-card);
      border-color: var(--border);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    }
    :host-context(body.dark-theme) .panel-header,
    :host-context(.dark-theme) .panel-header,
    :host-context(body.dark-theme) .panel-footer,
    :host-context(.dark-theme) .panel-footer {
      background: var(--bg-chrome);
      border-color: var(--border);
    }
    :host-context(body.dark-theme) .panel-title,
    :host-context(.dark-theme) .panel-title,
    :host-context(body.dark-theme) .item-title,
    :host-context(.dark-theme) .item-title,
    :host-context(body.dark-theme) .empty-title,
    :host-context(.dark-theme) .empty-title {
      color: var(--text-main);
    }
    :host-context(body.dark-theme) .notification-item,
    :host-context(.dark-theme) .notification-item {
      border-color: var(--border);
    }
    :host-context(body.dark-theme) .notification-item:hover,
    :host-context(.dark-theme) .notification-item:hover {
      background: var(--bg-subtle);
    }
    :host-context(body.dark-theme) .notification-item.unread,
    :host-context(.dark-theme) .notification-item.unread {
      background: rgba(99, 102, 241, 0.1);
    }
    :host-context(body.dark-theme) .item-icon-wrapper,
    :host-context(.dark-theme) .item-icon-wrapper {
      background: var(--bg-subtle);
    }

    @media (max-width: 640px) {
      .panel-header {
        padding: 0.75rem;
      }

      .notification-item {
        padding: 0.75rem;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .dropdown-panel,
      .bell-btn.has-unread .bell-icon,
      .badge {
        animation: none;
      }
    }
  `]
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  private userNotificationService = inject(UserNotificationService);
  private elementRef = inject(ElementRef);
  private ngZone = inject(NgZone);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  readonly supportsPopover =
    this.isBrowser &&
    typeof HTMLElement !== 'undefined' &&
    Object.hasOwn(HTMLElement.prototype, 'popover');

  @ViewChild('bellBtn') private bellBtnRef?: ElementRef<HTMLButtonElement>;

  private panelElement: HTMLElement | null = null;
  @ViewChild('dropdownPanel')
  set dropdownPanelRef(ref: ElementRef<HTMLElement> | undefined) {
    this.panelElement = ref?.nativeElement ?? null;
    if (this.panelElement && this.supportsPopover) {
      try {
        (this.panelElement as any).showPopover?.();
      } catch {}
    }
  }

  isOpen = signal<boolean>(false);
  panelStyle = signal<PanelPositionStyle>({
    top: 60,
    bottom: null,
    left: 12,
    width: 356,
    maxHeight: 420
  });
  // Vaqtni har 30 soniyada yangilab turish uchun reaktiv tick
  timeTick = signal<number>(Date.now());
  private timerId: any = null;

  // Signallarni to'g'ridan-to'g'ri servisdan olamiz
  notifications = this.userNotificationService.notifications;
  unreadCount = this.userNotificationService.unreadCount;
  isConnected = this.userNotificationService.isConnected;
  isLoading = this.userNotificationService.isLoading;

  private readonly onViewportChange = (): void => {
    if (!this.isOpen()) return;
    this.ngZone.run(() => this.updatePanelPosition());
  };

  ngOnInit(): void {
    this.timerId = setInterval(() => {
      this.timeTick.set(Date.now());
    }, 30000);

    if (this.isBrowser) {
      window.addEventListener('resize', this.onViewportChange, { passive: true });
      window.addEventListener('scroll', this.onViewportChange, { passive: true });
      window.visualViewport?.addEventListener('resize', this.onViewportChange, { passive: true });
      window.visualViewport?.addEventListener('scroll', this.onViewportChange, { passive: true });
    }
  }

  ngOnDestroy(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
    }
    if (this.isBrowser) {
      window.removeEventListener('resize', this.onViewportChange);
      window.removeEventListener('scroll', this.onViewportChange);
      window.visualViewport?.removeEventListener('resize', this.onViewportChange);
      window.visualViewport?.removeEventListener('scroll', this.onViewportChange);
    }
  }

  private getViewportBounds(): { left: number; top: number; width: number; height: number } {
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const layoutWidth = docEl?.clientWidth || window.innerWidth || 360;
    const layoutHeight = docEl?.clientHeight || window.innerHeight || 640;
    const vv = window.visualViewport;
    if (vv) {
      return {
        left: vv.offsetLeft,
        top: vv.offsetTop,
        width: Math.min(vv.width, layoutWidth),
        height: Math.min(vv.height, layoutHeight)
      };
    }
    return { left: 0, top: 0, width: layoutWidth, height: layoutHeight };
  }

  private updatePanelPosition(): void {
    if (!this.isBrowser) return;

    const vp = this.getViewportBounds();
    const edgeMargin = vp.width <= 480 ? 8 : 12;
    const gap = 8;

    const availableWidth = Math.max(240, vp.width - edgeMargin * 2);
    const panelWidth = vp.width <= 640
      ? availableWidth
      : Math.min(380, availableWidth);

    const rect = this.bellBtnRef?.nativeElement?.getBoundingClientRect();
    if (!rect) {
      this.panelStyle.set({
        top: Math.round(vp.top + 60),
        bottom: null,
        left: Math.round(vp.left + edgeMargin),
        width: Math.round(panelWidth),
        maxHeight: Math.max(220, Math.round(vp.height - 80))
      });
      return;
    }

    const preferredLeft = rect.right - panelWidth;
    const minLeft = vp.left + edgeMargin;
    const maxLeft = Math.max(minLeft, vp.left + vp.width - panelWidth - edgeMargin);
    const left = Math.round(Math.min(Math.max(preferredLeft, minLeft), maxLeft));

    const spaceBelow = vp.top + vp.height - rect.bottom - gap - edgeMargin;
    const spaceAbove = rect.top - vp.top - gap - edgeMargin;

    if (spaceBelow < 220 && spaceAbove > spaceBelow) {
      const layoutHeight = document.documentElement?.clientHeight || window.innerHeight || vp.height;
      const maxHeight = Math.max(180, Math.min(480, Math.floor(spaceAbove)));
      const bottom = Math.round(Math.max(edgeMargin, layoutHeight - rect.top + gap));
      this.panelStyle.set({
        top: null,
        bottom,
        left,
        width: Math.round(panelWidth),
        maxHeight
      });
      return;
    }

    const top = Math.round(Math.max(vp.top + edgeMargin, rect.bottom + gap));
    const maxHeight = Math.max(180, Math.min(480, Math.floor(vp.top + vp.height - top - edgeMargin)));
    this.panelStyle.set({
      top,
      bottom: null,
      left,
      width: Math.round(panelWidth),
      maxHeight
    });
  }

  toggleDropdown(event: Event): void {
    event.stopPropagation();
    const nextState = !this.isOpen();
    if (!nextState) {
      this.closeDropdown();
      return;
    }

    this.updatePanelPosition();
    this.isOpen.set(true);

    // Agar ochilsa, eng so'nggi ma'lumotlarni yangilab olamiz
    this.timeTick.set(Date.now());
    this.userNotificationService.loadNotifications(1, 15);
    this.userNotificationService.loadUnreadCount();
  }

  closeDropdown(): void {
    if (this.panelElement && this.supportsPopover) {
      try {
        (this.panelElement as any).hidePopover?.();
      } catch {}
    }
    this.isOpen.set(false);
  }

  markAllAsRead(): void {
    this.userNotificationService.markAllAsRead();
  }

  onItemClick(item: NotificationDto): void {
    this.closeDropdown();
    this.userNotificationService.handleNotificationClick(item);
  }

  getItemIcon(type: any): string {
    return getNotificationIcon(type);
  }

  formatTime(dateStr: string): string {
    // timeTick signalini chaqirib qo'yish orqali vaqt o'tishi bilan qayta hisoblanadi
    this.timeTick();
    return formatNotificationTime(dateStr);
  }

  // Tashqariga bosilganda dropdownni yopish
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.closeDropdown();
    }
  }

  // Escape tugmasi bosilganda dropdownni yopish
  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeDropdown();
  }
}
