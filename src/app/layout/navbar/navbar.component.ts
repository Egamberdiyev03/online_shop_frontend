import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { AuthStateService } from '../../core/services/auth-state.service';
import { BackButtonService } from '../../core/services/back-button.service';
import { NotificationBellComponent } from '../../shared/components/notification-bell/notification-bell.component';
import { BackButtonComponent } from '../../shared/components/back-button/back-button.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule, NotificationBellComponent, BackButtonComponent],
  template: `
    <header class="navbar-wrapper">
      <nav class="main-nav">
        @if (backButtonService.showBack()) {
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
                  aria-label="Savat"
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
            <!-- Brand Logo -->
            <a [routerLink]="authState.isCurier() ? '/curier/dashboard' : '/products'" class="brand-logo">
              <div class="logo-icon">🛍️</div>
              <div class="logo-text">
                <span class="brand-name">Online<strong>Shop</strong></span>
                <span class="brand-tag">E-COMMERCE</span>
              </div>
            </a>

            <!-- Right Actions: faqat Bildirishnoma (mehmon uchun Kirish) -->
            <div class="nav-actions">
              @if (authState.isAuthenticated()) {
                <app-notification-bell></app-notification-bell>
              } @else {
                <a routerLink="/login" class="login-pill-btn">Kirish</a>
              }
            </div>
          </div>
        }
      </nav>
    </header>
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
      background: var(--bg-card, #ffffff);
      border-bottom: 1px solid var(--border, #e2e8f0);
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
      width: 100%;
    }

    .main-nav {
      padding: calc(0.55rem + env(safe-area-inset-top, 0px)) 0.85rem 0.55rem;
    }

    .nav-container {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      min-height: 44px;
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
      color: var(--text-main, #0f172a);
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
      font-size: 1.35rem;
      background: var(--primary-light, #eef2ff);
      border: 1px solid #c7d2fe;
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 10px;
      flex-shrink: 0;
    }

    .logo-text {
      display: flex;
      flex-direction: column;
    }

    .brand-name {
      font-size: 1.2rem;
      font-weight: 700;
      color: var(--text-main, #0f172a);
      letter-spacing: -0.03em;
      line-height: 1.1;
    }

    .brand-name strong {
      color: var(--primary, #4f46e5);
      font-weight: 900;
    }

    .brand-tag {
      font-size: 0.58rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: var(--text-light, #64748b);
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
      background: var(--primary, #4f46e5);
      color: #ffffff;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      transition: background-color 0.2s ease;
    }

    .login-pill-btn:hover {
      background: var(--primary-hover, #4338ca);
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
      border: 1px solid var(--border, #e2e8f0);
      background: var(--bg-subtle, #f1f5f9);
      color: var(--text-main, #0f172a);
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .cart-icon-btn:hover {
      background: var(--primary-light, #eef2ff);
      border-color: var(--primary, #4f46e5);
      color: var(--primary, #4f46e5);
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
      border-radius: 9999px;
      background: var(--primary, #4f46e5);
      color: #ffffff;
      font-size: 0.65rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }

    /* Dark theme */
    :host-context(body.dark-theme) .navbar-wrapper {
      background: #0f172a;
      border-bottom-color: #1e293b;
    }

    :host-context(body.dark-theme) .brand-name,
    :host-context(body.dark-theme) .inner-page-title {
      color: #f8fafc;
    }

    :host-context(body.dark-theme) .logo-icon {
      background: #1e1b4b;
      border-color: #3730a3;
    }

    :host-context(body.dark-theme) .cart-icon-btn {
      background: #1e293b;
      border-color: #334155;
      color: #f8fafc;
    }

    :host-context(body.dark-theme) .cart-icon-btn:hover {
      background: #312e81;
      border-color: #6366f1;
      color: #a5b4fc;
    }
  `]
})
export class NavbarComponent {
  cartService = inject(CartService);
  authState = inject(AuthStateService);
  backButtonService = inject(BackButtonService);
  private router = inject(Router);

  get showInnerCartShortcut(): boolean {
    if (!this.authState.canUseCart()) return false;
    const cleanUrl = (this.router.url || '').split('?')[0];
    return cleanUrl !== '/cart';
  }
}
