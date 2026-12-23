import { Component, OnInit, OnDestroy, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { Subscription, of } from 'rxjs';
import { catchError, filter } from 'rxjs/operators';
import { CartService } from '../../core/services/cart.service';
import { AuthStateService } from '../../core/services/auth-state.service';
import { CurierService } from '../../core/services/curier.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { ThemeService } from '../../core/services/theme.service';
import { UserNotificationService } from '../../core/services/user-notification.service';
import { BackButtonService } from '../../core/services/back-button.service';
import { PaymentStatus } from '../../core/models/payment.model';
import { NotificationBellComponent } from '../../shared/components/notification-bell/notification-bell.component';
import { LayoutService } from '../layout.service';
import { NavIconComponent } from '../nav-icon/nav-icon.component';
import { BackButtonComponent } from '../../shared/components/back-button/back-button.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule, NotificationBellComponent, BackButtonComponent, NavIconComponent],
  template: `
    <header class="navbar-wrapper">
      <nav class="main-nav" aria-label="Yuqori panel">
        @if (authState.isAdminRole()) {
          <!-- Admin Desktop Bar (>= 769px): keng kompyuter boshqaruv paneli -->
          <div class="admin-desktop-container">
            <a routerLink="/admin" class="brand-logo">
              <img class="logo-icon" src="icons/icon.svg" alt="" width="38" height="38" />
              <div class="logo-text">
                <span class="brand-name">Online<strong>Shop</strong></span>
                <span class="brand-tag">ADMIN PANEL</span>
              </div>
            </a>

            <div class="admin-nav-links">
              <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link">
                Boshqaruv
              </a>

              @if (authState.userRole() !== 'BranchAdmin') {
                <a routerLink="/products" routerLinkActive="active" class="nav-link">
                  Mahsulotlar
                </a>
              }

              @if (authState.isSuperAdmin()) {
                <a routerLink="/companies" routerLinkActive="active" class="nav-link">
                  Kompaniyalar
                </a>
                <a routerLink="/categories" routerLinkActive="active" class="nav-link">
                  Kategoriyalar
                </a>
                <a routerLink="/customers" routerLinkActive="active" class="nav-link">
                  Mijozlar
                </a>
              }

              @if (authState.isCompanyAdmin() && authState.userCompanyId()) {
                <a [routerLink]="['/companies', authState.userCompanyId()]" routerLinkActive="active" class="nav-link">
                  Kompaniyam
                </a>
              }

              @if (authState.isBranchManager() && authState.userBranchId()) {
                <a [routerLink]="['/branches', authState.userBranchId()]" routerLinkActive="active" class="nav-link">
                  Mening Filialim
                </a>
              }

              <a routerLink="/orders" routerLinkActive="active" class="nav-link">
                <span>Buyurtmalar</span>
                @if (pendingOrdersCount > 0) {
                  <span class="nav-count-badge">{{ pendingOrdersCount }}</span>
                }
              </a>

              <a routerLink="/admin/payments" routerLinkActive="active" class="nav-link">
                <span>To'lovlar</span>
                @if (pendingPaymentsCount > 0) {
                  <span class="nav-count-badge">{{ pendingPaymentsCount }}</span>
                }
              </a>

              <a routerLink="/admin/curiers" routerLinkActive="active" class="nav-link">
                <span>Kuryerlar</span>
                @if ((authState.isSuperAdmin() || authState.userRole() === 'BranchManager') && pendingCurierAppsCount > 0) {
                  <span class="nav-count-badge">{{ pendingCurierAppsCount }}</span>
                }
              </a>

              @if (authState.isSuperAdmin() || authState.userRole() === 'BranchManager') {
                <a routerLink="/admin/cash" routerLinkActive="active" class="nav-link">
                  Naqd pul
                </a>
              }

              <a routerLink="/admin/comments" routerLinkActive="active" class="nav-link">
                Sharhlar
              </a>
            </div>

            <div class="nav-actions">
              <ng-container [ngTemplateOutlet]="themeToggle"></ng-container>

              <app-notification-bell></app-notification-bell>

              <a routerLink="/profile" routerLinkActive="active" class="profile-link" title="Profil">
                <span class="profile-avatar">{{ userInitials }}</span>
                <span class="profile-text">Profil</span>
              </a>
            </div>
          </div>

          <!-- Admin Mobile Header (<= 768px) -->
          <div class="admin-mobile-header">
            @if (backButtonService.showBack()) {
              <div class="inner-nav-container">
                <div class="inner-nav-left">
                  <app-back-button></app-back-button>
                </div>
                <div class="inner-nav-center">
                  <span class="inner-page-title">{{ backButtonService.pageTitle() }}</span>
                </div>
                <div class="inner-nav-right">
                  <span class="inner-right-spacer" aria-hidden="true"></span>
                </div>
              </div>
            } @else {
              <div class="nav-container">
                <a routerLink="/admin" class="brand-logo">
                  <img class="logo-icon" src="icons/icon.svg" alt="" width="38" height="38" />
                  <div class="logo-text">
                    <span class="brand-name">Online<strong>Shop</strong></span>
                    <span class="brand-tag">ADMIN</span>
                  </div>
                </a>
                <div class="nav-actions">
                  <app-notification-bell></app-notification-bell>
                </div>
              </div>
            }
          </div>
        } @else {
          <!-- Kompyuterda mijoz va mehmon: havolalar yuqori panelda -->
          @if (layout.hasDesktopHeader()) {
            <div class="shop-desktop" [class.with-back]="backButtonService.showBack()">
              <div class="shop-desktop-start">
                @if (backButtonService.showBack()) {
                  <app-back-button></app-back-button>
                }
                <a routerLink="/products" class="brand-logo" aria-label="OnlineShop, bosh sahifa">
                  <img class="logo-icon" src="icons/icon.svg" alt="" width="38" height="38" />
                  <span class="brand-name">Online<strong>Shop</strong></span>
                </a>
              </div>

              <div class="shop-links">
                @for (item of layout.navItems(); track item.path) {
                  <a
                    class="shop-link"
                    [routerLink]="item.path"
                    routerLinkActive="active"
                    [routerLinkActiveOptions]="layout.activeOptions(item)"
                    ariaCurrentWhenActive="page"
                  >
                    <app-nav-icon [name]="item.icon"></app-nav-icon>
                    {{ item.label }}
                    @if (item.showCartCount && cartService.cartCount() > 0) {
                      <span class="nav-count-badge">{{ cartService.cartCount() > 99 ? '99+' : cartService.cartCount() }}</span>
                    }
                  </a>
                }
              </div>

              <div class="nav-actions">
                <ng-container [ngTemplateOutlet]="themeToggle"></ng-container>
                @if (authState.isAuthenticated()) {
                  <app-notification-bell></app-notification-bell>
                }
              </div>
            </div>
          } @else if (backButtonService.showBack()) {
            <!-- Mijoz / Mehmon / Kuryer uchun Mobile-First PWA header -->
            <div class="inner-nav-container">
              <div class="inner-nav-left">
                <app-back-button></app-back-button>
              </div>

              <div class="inner-nav-center">
                <span class="inner-page-title">{{ backButtonService.pageTitle() }}</span>
              </div>

              <div class="inner-nav-right">
                @if (showInnerCartShortcut) {
                  <a
                    routerLink="/cart"
                    class="cart-icon-btn"
                    [attr.aria-label]="'Savat, ' + cartService.cartCount() + ' ta mahsulot'"
                    title="Savatcha"
                  >
                    <svg class="cart-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="9" cy="20" r="1.5" />
                      <circle cx="18" cy="20" r="1.5" />
                      <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6" />
                    </svg>
                    @if (cartService.cartCount() > 0) {
                      <span class="cart-badge">{{ cartService.cartCount() > 99 ? '99+' : cartService.cartCount() }}</span>
                    }
                  </a>
                } @else {
                  <span class="inner-right-spacer" aria-hidden="true"></span>
                }
              </div>
            </div>
          } @else {
            <div class="nav-container">
              <a [routerLink]="authState.isCurier() ? '/curier/dashboard' : '/products'" class="brand-logo">
                <img class="logo-icon" src="icons/icon.svg" alt="" width="38" height="38" />
                <div class="logo-text">
                  <span class="brand-name">Online<strong>Shop</strong></span>
                  <span class="brand-tag">E-COMMERCE</span>
                </div>
              </a>

              <div class="nav-actions">
                @if (authState.isAuthenticated()) {
                  <app-notification-bell></app-notification-bell>
                } @else {
                  <a routerLink="/login" class="login-pill-btn">Kirish</a>
                }
              </div>
            </div>
          }
        }
      </nav>
    </header>

    <ng-template #themeToggle>
      <button
        type="button"
        class="theme-toggle-btn"
        (click)="toggleTheme()"
        [attr.aria-label]="themeService.isDarkMode() ? 'Kunduzgi rejimga o\\'tish' : 'Tungi rejimga o\\'tish'"
        [attr.title]="themeService.isDarkMode() ? 'Kunduzgi rejim' : 'Tungi rejim'"
      >
        @if (themeService.isDarkMode()) {
          <svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5"/>
            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
          </svg>
        } @else {
          <svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
          </svg>
        }
      </button>
    </ng-template>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      position: sticky;
      top: 0;
      z-index: 1000;
    }

    .navbar-wrapper {
      background: var(--bg-chrome);
      border-bottom: 1px solid var(--border);
      width: 100%;
    }

    .main-nav {
      min-height: var(--app-header-height, 62px);
      display: flex;
      align-items: center;
      padding: calc(0.5rem + var(--safe-top)) calc(var(--page-gutter) + var(--safe-right)) 0.5rem calc(var(--page-gutter) + var(--safe-left));
    }

    /* Mijozlar uchun kompyuter paneli */
    .shop-desktop {
      width: 100%;
      max-width: 1232px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 1rem;
    }

    .shop-desktop-start {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .shop-desktop .nav-actions {
      justify-self: end;
    }

    .shop-links {
      display: flex;
      gap: 0.25rem;
    }

    .shop-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 44px;
      padding: 0 0.875rem;
      border-radius: var(--radius-lg);
      color: var(--text-muted);
      font-size: 0.9375rem;
      font-weight: 600;
      white-space: nowrap;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .shop-link:hover {
      background: var(--bg-subtle);
      color: var(--text-main);
    }

    .shop-link.active {
      background: var(--primary-light);
      color: var(--primary-text);
    }

    @media (max-width: 900px) {
      .shop-link app-nav-icon,
      .with-back .brand-name { display: none; }
    }



    .nav-container {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      min-height: 44px;
    }

    /* Admin Desktop Header */
    .admin-desktop-container {
      display: none;
    }

    .admin-mobile-header {
      display: block;
      width: 100%;
    }

    @media (min-width: 769px) {
      .admin-desktop-container {
        width: 100%;
        max-width: 1360px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        min-height: 48px;
      }

      .admin-mobile-header {
        display: none;
      }
    }

    .admin-nav-links {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      flex-wrap: wrap;
      min-width: 0;
      flex: 1;
      justify-content: center;
    }

    .nav-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.45rem 0.68rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-muted);
      text-decoration: none;
      border-radius: 8px;
      white-space: nowrap;
      transition: all 0.2s ease;
    }

    .nav-link:hover {
      color: var(--primary-text);
      background-color: var(--bg-subtle);
    }

    .nav-link.active {
      color: var(--primary-text);
      background-color: var(--primary-light);
      font-weight: 700;
    }

    .nav-count-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 19px;
      height: 19px;
      padding: 0 5px;
      border-radius: var(--radius-full);
      background: var(--danger-solid);
      color: #ffffff;
      font-size: 0.7rem;
      font-weight: 800;
      line-height: 1;
    }

    .theme-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      cursor: pointer;
      color: var(--text-muted);
      transition: all 0.2s ease;
    }

    .theme-toggle-btn:hover {
      background: var(--primary-light);
      border-color: var(--primary);
      color: var(--primary-text);
    }

    .theme-icon {
      width: 19px;
      height: 19px;
    }

    .profile-link {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.3rem 0.7rem 0.3rem 0.3rem;
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-full);
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .profile-link:hover,
    .profile-link.active {
      background: var(--primary-light);
      border-color: var(--primary);
    }

    .profile-avatar {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: var(--primary);
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .profile-text {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-main);
    }

    /* Inner Page Header: [←] [Sahifa nomi] [Savat/Spacer] */
    .inner-nav-container {
      width: 100%;
      display: grid;
      grid-template-columns: minmax(44px, 1fr) minmax(0, auto) minmax(44px, 1fr);
      align-items: center;
      gap: 0.5rem;
      min-height: 44px;
    }

    .inner-nav-left {
      display: flex;
      align-items: center;
      justify-self: start;
    }

    .inner-nav-center {
      display: flex;
      align-items: center;
      justify-content: center;
      justify-self: center;
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
    }

    .inner-page-title {
      font-size: 1.02rem;
      font-weight: 700;
      color: var(--text-main);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-align: center;
    }

    .inner-nav-right {
      display: flex;
      align-items: center;
      justify-self: end;
    }

    .inner-right-spacer {
      width: 44px;
      height: 44px;
      display: inline-block;
    }

    /* Brand Logo */
    .brand-logo {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      text-decoration: none;
      flex-shrink: 0;
      min-height: 44px;
    }

    .logo-icon {
      width: 38px;
      height: 38px;
      flex-shrink: 0;
    }

    .logo-text {
      display: flex;
      flex-direction: column;
    }

    .brand-name {
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--text-main);
      letter-spacing: -0.03em;
      line-height: 1.1;
    }

    .brand-name strong {
      color: var(--primary-text);
      font-weight: 900;
    }

    .brand-tag {
      font-size: 0.58rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: var(--text-light);
      margin-top: 2px;
    }

    /* Nav Actions */
    .nav-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-shrink: 0;
    }

    .login-pill-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 1rem;
      border-radius: 12px;
      background: var(--primary);
      color: #ffffff;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      transition: background-color 0.2s ease;
    }

    .login-pill-btn:hover {
      background: var(--primary-hover);
    }

    .cart-icon-btn {
      position: relative;
      width: 44px;
      height: 44px;
      min-width: 44px;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--text-main);
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .cart-icon-btn:hover {
      background: var(--primary-light);
      border-color: var(--primary);
      color: var(--primary-text);
    }

    .cart-svg {
      width: 20px;
      height: 20px;
    }

    .cart-badge {
      position: absolute;
      top: 3px;
      right: 3px;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: var(--radius-full);
      background: var(--danger-solid);
      color: #ffffff;
      font-size: 0.65rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }

  `]
})
export class NavbarComponent implements OnInit, OnDestroy {
  cartService = inject(CartService);
  authState = inject(AuthStateService);
  curierService = inject(CurierService);
  private orderService = inject(OrderService);
  private paymentService = inject(PaymentService);
  private userNotification = inject(UserNotificationService);
  backButtonService = inject(BackButtonService);
  themeService = inject(ThemeService);
  layout = inject(LayoutService);
  private router = inject(Router);

  pendingOrdersCount = 0;
  pendingPaymentsCount = 0;
  pendingCurierAppsCount = 0;

  private sub = new Subscription();
  private lastBadgeFetchAt = 0;

  constructor() {
    effect(() => {
      const isAuth = this.authState.isAuthenticated();
      const role = this.authState.userRole();
      this.userNotification.unreadCount();
      this.userNotification.lastCurierApplicationAt();

      if (isAuth && role && this.authState.isAdminRole()) {
        this.loadAdminBadges();
      } else {
        this.pendingOrdersCount = 0;
        this.pendingPaymentsCount = 0;
        this.pendingCurierAppsCount = 0;
      }
    });
  }

  ngOnInit(): void {
    this.sub.add(
      this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
        if (this.authState.isAuthenticated() && this.authState.isAdminRole()) {
          this.loadAdminBadges();
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  get userInitials(): string {
    const name = this.authState.userName() || '';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase() || 'A';
  }

  get showInnerCartShortcut(): boolean {
    if (!this.authState.canUseCart()) return false;
    const cleanUrl = (this.router.url || '').split('?')[0];
    return cleanUrl !== '/cart';
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  private loadAdminBadges(): void {
    const now = Date.now();
    if (now - this.lastBadgeFetchAt < 500) return;
    this.lastBadgeFetchAt = now;

    const role = this.authState.userRole();
    const branchId = (role === 'BranchManager' || role === 'BranchAdmin')
      ? (this.authState.userBranchId() || undefined)
      : undefined;

    this.paymentService.getAllPayments(PaymentStatus.Pending, branchId).pipe(
      catchError(() => of([]))
    ).subscribe(payments => {
      this.pendingPaymentsCount = (payments || []).filter(p => p.paymentMethod !== 'Cash').length;
    });

    if (role === 'SuperAdmin' || role === 'CompanyAdmin' || role === 'BranchManager') {
      this.orderService.getAllPaged({
        pageNumber: 1,
        pageSize: 1,
        filters: { status: 'Pending' }
      }).pipe(
        catchError(() => of({ items: [], totalCount: 0, pageNumber: 1, pageSize: 1, totalPages: 0, hasPreviousPage: false, hasNextPage: false }))
      ).subscribe(res => {
        this.pendingOrdersCount = res?.totalCount || 0;
      });
    } else {
      this.pendingOrdersCount = 0;
    }

    if (role === 'SuperAdmin' || role === 'BranchManager') {
      this.curierService.getPendingApplications(1, 1).pipe(
        catchError(() => of({ items: [], totalCount: 0, pageNumber: 1, pageSize: 1, totalPages: 0, hasPreviousPage: false, hasNextPage: false }))
      ).subscribe(res => {
        this.pendingCurierAppsCount = res?.totalCount || 0;
      });
    } else {
      this.pendingCurierAppsCount = 0;
    }
  }
}
