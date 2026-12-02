import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { AuthStateService } from '../../core/services/auth-state.service';
import { CurierService } from '../../core/services/curier.service';
import { TelegramService } from '../../core/services/telegram.service';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="bottom-nav" aria-label="Asosiy navigatsiya">
      @if (authState.isCurier()) {
        @if (curierService.myProfile()?.isActive !== false) {
          <a
            routerLink="/curier/dashboard"
            routerLinkActive="active"
            class="nav-item"
            (click)="onNavClick()"
          >
            <span class="nav-icon-wrap">
              <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="7" height="9" rx="1.5" />
                <rect x="14" y="3" width="7" height="5" rx="1.5" />
                <rect x="14" y="12" width="7" height="9" rx="1.5" />
                <rect x="3" y="16" width="7" height="5" rx="1.5" />
              </svg>
            </span>
            <span class="nav-label">Kabinet</span>
          </a>

          <a
            routerLink="/curier/deliveries"
            routerLinkActive="active"
            class="nav-item"
            (click)="onNavClick()"
          >
            <span class="nav-icon-wrap">
              <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M16.5 9.4l-9-5.19" />
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </span>
            <span class="nav-label">Yetkazma</span>
          </a>
        }

        <a
          routerLink="/profile"
          routerLinkActive="active"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span class="nav-label">Profil</span>
        </a>
      } @else if (authState.isAdminRole()) {
        @if (authState.userRole() !== 'BranchAdmin') {
          <a
            routerLink="/products"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
            class="nav-item"
            (click)="onNavClick()"
          >
            <span class="nav-icon-wrap">
              <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
              </svg>
            </span>
            <span class="nav-label">Bosh sahifa</span>
          </a>
        }

        <a
          routerLink="/orders"
          routerLinkActive="active"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
              <line x1="9" y1="12" x2="15" y2="12" />
              <line x1="9" y1="16" x2="13" y2="16" />
            </svg>
          </span>
          <span class="nav-label">Buyurtmalar</span>
        </a>

        <a
          routerLink="/admin"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </span>
          <span class="nav-label">Admin</span>
        </a>

        <a
          routerLink="/profile"
          routerLinkActive="active"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span class="nav-label">Profil</span>
        </a>
      } @else {
        <a
          routerLink="/products"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
            </svg>
          </span>
          <span class="nav-label">Bosh sahifa</span>
        </a>

        <a
          routerLink="/orders"
          routerLinkActive="active"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
              <line x1="9" y1="12" x2="15" y2="12" />
              <line x1="9" y1="16" x2="13" y2="16" />
            </svg>
          </span>
          <span class="nav-label">Buyurtmalar</span>
        </a>

        <a
          routerLink="/cart"
          routerLinkActive="active"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="18" cy="20" r="1.5" />
              <path d="M2 3h3l2.2 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6" />
            </svg>
            @if (cartService.cartCount() > 0) {
              <span class="cart-badge">{{ cartService.cartCount() > 99 ? '99+' : cartService.cartCount() }}</span>
            }
          </span>
          <span class="nav-label">Savat</span>
        </a>

        <a
          [routerLink]="authState.isAuthenticated() ? '/profile' : '/login'"
          routerLinkActive="active"
          #profileLink="routerLinkActive"
          [attr.aria-current]="profileLink.isActive ? 'page' : null"
          class="nav-item"
          (click)="onNavClick()"
        >
          <span class="nav-icon-wrap">
            <svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span class="nav-label">{{ authState.isAuthenticated() ? 'Profil' : 'Kirish' }}</span>
        </a>
      }
    </nav>
  `,
  styles: [`
    .bottom-nav {
      position: fixed;
      bottom: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 100%;
      max-width: 480px;
      height: calc(64px + env(safe-area-inset-bottom, 0px));
      padding: 4px 6px env(safe-area-inset-bottom, 0px);
      background: var(--bg-card, #ffffff);
      border-top: 1px solid var(--border, #e2e8f0);
      display: flex;
      justify-content: space-around;
      align-items: center;
      z-index: 1000;
      box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.06);
      box-sizing: border-box;
    }

    :host-context(body.dark-theme) .bottom-nav {
      background: #0f172a;
      border-top-color: #1e293b;
      box-shadow: 0 -4px 18px rgba(0, 0, 0, 0.35);
    }

    .nav-item {
      flex: 1;
      min-width: 44px;
      min-height: 52px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      padding: 4px 2px;
      text-decoration: none;
      color: var(--text-muted, #64748b);
      transition: color 0.2s ease, transform 0.15s ease;
      -webkit-tap-highlight-color: transparent;
    }

    .nav-item:active {
      transform: scale(0.94);
    }

    .nav-icon-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 52px;
      height: 30px;
      border-radius: 9999px;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .nav-svg {
      width: 21px;
      height: 21px;
      display: block;
    }

    .nav-label {
      font-size: 0.6875rem;
      font-weight: 600;
      line-height: 1.1;
      white-space: nowrap;
      letter-spacing: -0.01em;
    }

    .nav-item.active {
      color: var(--primary, #4f46e5);
    }

    .nav-item.active .nav-icon-wrap {
      background: var(--primary-light, #e0e7ff);
      color: var(--primary, #4f46e5);
    }

    .nav-item.active .nav-label {
      font-weight: 700;
    }

    :host-context(body.dark-theme) .nav-item {
      color: #94a3b8;
    }

    :host-context(body.dark-theme) .nav-item.active {
      color: #a5b4fc;
    }

    :host-context(body.dark-theme) .nav-item.active .nav-icon-wrap {
      background: rgba(99, 102, 241, 0.22);
      color: #a5b4fc;
    }

    .cart-badge {
      position: absolute;
      top: -2px;
      right: 4px;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      background: var(--danger, #ef4444);
      color: #ffffff;
      font-size: 0.65rem;
      font-weight: 800;
      border-radius: 9999px;
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      border: 2px solid var(--bg-card, #ffffff);
      box-sizing: border-box;
    }

    :host-context(body.dark-theme) .cart-badge {
      border-color: #0f172a;
    }

    @media (min-width: 481px) {
      .bottom-nav {
        border-left: 1px solid var(--border, #e2e8f0);
        border-right: 1px solid var(--border, #e2e8f0);
      }

      :host-context(body.dark-theme) .bottom-nav {
        border-left-color: #1e293b;
        border-right-color: #1e293b;
      }
    }
  `]
})
export class BottomNavComponent {
  cartService = inject(CartService);
  authState = inject(AuthStateService);
  curierService = inject(CurierService);
  private tg = inject(TelegramService);

  onNavClick(): void {
    this.tg.hapticImpact('light');
  }
}
