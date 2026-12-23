import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PwaService } from '../../../core/services/pwa.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { TelegramService } from '../../../core/services/telegram.service';

const DISMISSED_KEY = 'pwa_install_dismissed_at';
/** Rad etilgandan keyin necha kun qayta so'ralmaydi */
const DISMISS_DAYS = 14;
const INSTALL_DELAY_MS = 6000;

@Component({
  selector: 'app-pwa-install-prompt',
  standalone: true,
  templateUrl: './pwa-install-prompt.component.html',
  styleUrl: './pwa-install-prompt.component.css'
})
export class PwaInstallPromptComponent {
  public pwa = inject(PwaService);
  private authState = inject(AuthStateService);
  private router = inject(Router);
  private tg = inject(TelegramService);
  private ready = signal(false);
  public dismissed = signal<boolean>(false);
  public showIosGuide = signal<boolean>(false);

  constructor() {
    this.dismissed.set(this.wasDismissedRecently());
    // Ilova ochilishi bilan emas, foydalanuvchi mahsulotlarni ko'rib ulgurgach taklif qilamiz
    const timer = setTimeout(() => this.ready.set(true), INSTALL_DELAY_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  get shouldShow(): boolean {
    if (this.authState.isAdminRole()) return false;
    if (this.dismissed() || !this.ready() || this.tg.isMiniApp()) return false;
    // Faqat bosh sahifada: savat va mahsulot sahifasidagi xarid tugmalarini to'smasligi kerak
    if (this.router.url.split(/[?#]/)[0] !== '/products') return false;
    if (this.pwa.isInstalled() || this.pwa.isStandalone()) return false;
    return this.pwa.canInstall() || this.pwa.shouldShowIosInstallGuide();
  }

  async install(): Promise<void> {
    if (this.pwa.platform() === 'ios') {
      this.showIosGuide.set(true);
      return;
    }
    await this.pwa.promptInstall();
  }

  dismiss(): void {
    this.dismissed.set(true);
    this.showIosGuide.set(false);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // localStorage yopiq bo'lsa, tanlov shu sessiyada amal qiladi
    }
  }

  private wasDismissedRecently(): boolean {
    try {
      const at = Number(localStorage.getItem(DISMISSED_KEY));
      return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
    } catch {
      return false;
    }
  }

  closeIosGuide(): void {
    this.showIosGuide.set(false);
  }
}
