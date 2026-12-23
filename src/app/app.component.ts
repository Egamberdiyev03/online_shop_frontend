import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { LayoutService } from './layout/layout.service';
import { ToastComponent } from './shared/components/toast/toast.component';
import { BottomNavComponent } from './layout/bottom-nav/bottom-nav.component';
import { PwaInstallPromptComponent } from './shared/components/pwa-install-prompt/pwa-install-prompt.component';
import { UpdatePromptComponent } from './shared/components/update-prompt/update-prompt.component';
import { OfflineNoticeComponent } from './shared/components/offline-notice/offline-notice.component';
import { ScrollMemoryService } from './layout/scroll-memory.service';
import { AuthService } from './core/services/auth.service';
import { AuthStateService } from './core/services/auth-state.service';
import { CartService } from './core/services/cart.service';
import { TelegramService } from './core/services/telegram.service';
import { BackButtonService } from './core/services/back-button.service';
import { UserNotificationService } from './core/services/user-notification.service';
import { CurierLocationService } from './core/services/curier-location.service';
import { PwaService } from './core/services/pwa.service';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, ToastComponent, BottomNavComponent, PwaInstallPromptComponent, UpdatePromptComponent, OfflineNoticeComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  title = 'OnlineShop-Frontend';

  private authService = inject(AuthService);
  public authState = inject(AuthStateService);
  private cartService = inject(CartService); // Global savat sinxronizatsiyasi (F5, login, Mini App)
  tg = inject(TelegramService);
  backButton = inject(BackButtonService); // Telegram va ichki sahifalar navigatsiya boshqaruvi
  layout = inject(LayoutService); // Ekran kengligi va rolga mos qobiq
  showBottomNav = computed(() => !this.backButton.hideBottomNav() && !this.layout.hasDesktopHeader());
  private userNotification = inject(UserNotificationService); // Global SignalR va kuryer ovozli xabarlari
  private curierLocation = inject(CurierLocationService); // Kuryer Online bo'lganda barcha sahifalarda GPS yuborish
  private pwa = inject(PwaService); // PWA install prompt va update boshqaruvi
  private themeService = inject(ThemeService); // Saqlangan dark/light temani ilova ochilishida qo'llash

  constructor() {
    inject(ScrollMemoryService).start();
  }

  ngOnInit(): void {
    try {
      const tgApp = this.tg.webApp;
      if (!tgApp) return;

      tgApp.ready?.();
      tgApp.expand?.();

      // Mini App ichida va hali kirmagan bo'lsa, avtomatik kiramiz
      if (tgApp.initData && !this.authState.isAuthenticated()) {
        this.authService.telegramMiniAppLogin(tgApp.initData).subscribe({
          error: err => console.warn('Mini App login:', err?.message ?? err)
        });
      }
    } catch (e) {
      console.warn('Telegram WebApp init warning:', e);
    }
  }
}
