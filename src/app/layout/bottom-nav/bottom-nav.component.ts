import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { TelegramService } from '../../core/services/telegram.service';
import { LayoutService } from '../layout.service';
import { NavIconComponent } from '../nav-icon/nav-icon.component';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterModule, NavIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tabbar" aria-label="Asosiy navigatsiya">
      <div class="tabbar-inner">
        @for (item of layout.navItems(); track item.path) {
          <a
            class="tab"
            [routerLink]="item.path"
            routerLinkActive="active"
            [routerLinkActiveOptions]="layout.activeOptions(item)"
            ariaCurrentWhenActive="page"
            [attr.aria-label]="item.showCartCount && cartCount() ? item.label + ', ' + cartCount() + ' ta mahsulot' : null"
            (click)="onNavClick(item.path, $event)"
          >
            <span class="tab-icon">
              <app-nav-icon [name]="item.icon"></app-nav-icon>
              @if (item.showCartCount && cartCount()) {
                <!-- @for: son o'zgarganda element qayta yaratiladi va "sakrash" animatsiyasi ishlaydi -->
                @for (count of [cartCount()]; track count) {
                  <span class="tab-badge">{{ count > 99 ? '99+' : count }}</span>
                }
              }
            </span>
            <span class="tab-label">{{ item.label }}</span>
          </a>
        }
      </div>
    </nav>
  `,
  styles: [`
    .tabbar {
      position: fixed;
      inset: auto 0 0;
      margin-inline: auto;
      width: 100%;
      max-width: var(--app-shell-width, 480px);
      height: calc(var(--bottom-nav-height) + var(--safe-bottom));
      padding: 0 var(--safe-right) var(--safe-bottom) var(--safe-left);
      background: var(--bg-chrome);
      border-top: 1px solid var(--border);
      z-index: 1000;
    }

    .tabbar-inner {
      display: flex;
      max-width: 560px;
      height: 100%;
      margin: 0 auto;
      padding: 0 4px;
    }

    .tab {
      flex: 1;
      min-width: 44px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--text-muted);
      border-radius: var(--radius-lg);
      transition: color 0.2s ease;
      -webkit-tap-highlight-color: transparent;
    }

    .tab-icon {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 30px;
      border-radius: var(--radius-full);
      transition: background-color 0.2s ease, transform 0.15s ease;
    }

    .tab:active .tab-icon { transform: scale(0.9); }

    .tab-label {
      font-size: 0.6875rem;
      font-weight: 600;
      line-height: 1.1;
      white-space: nowrap;
    }

    .tab.active { color: var(--primary-text); }
    .tab.active .tab-icon { background: var(--primary-light); }
    .tab.active .tab-label { font-weight: 700; }

    .tab:focus-visible { outline-offset: -3px; }

    .tab-badge {
      position: absolute;
      top: -4px;
      right: 4px;
      min-width: 19px;
      height: 19px;
      padding: 0 5px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--danger-solid);
      color: #fff;
      font-size: 0.6875rem;
      font-weight: 700;
      line-height: 1;
      border-radius: var(--radius-full);
      box-shadow: 0 0 0 2px var(--bg-chrome);
      animation: badge-pop 0.25s ease-out;
    }

    @keyframes badge-pop {
      from { transform: scale(0.5); }
      60% { transform: scale(1.15); }
      to { transform: scale(1); }
    }

    @media (prefers-reduced-motion: reduce) {
      .tab-badge { animation: none; }
      .tab, .tab-icon { transition: none; }
    }
  `]
})
export class BottomNavComponent {
  layout = inject(LayoutService);
  cartCount = inject(CartService).cartCount;
  private tg = inject(TelegramService);
  private router = inject(Router);

  onNavClick(path: string, event: MouseEvent): void {
    this.tg.hapticImpact('light');
    // Barmoq bilan bosilgach fokus ramkasi qolib ketmasin (klaviaturada detail = 0, ramka saqlanadi)
    if (event.detail > 0) (event.currentTarget as HTMLElement).blur();
    // Turgan bo'lim yana bosilsa, sahifa tepasiga qaytadi
    if (this.router.url.split(/[?#]/)[0] === path) window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
