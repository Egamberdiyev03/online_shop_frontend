import { Injectable, signal, computed, effect, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TelegramService } from './telegram.service';
import { telegramPalette } from '../utils/telegram-palette';

export type ThemeMode = 'light' | 'dark';

/**
 * Tema uchun yagona manba: `dark-theme` klassini va rang tokenlarini faqat shu servis o'rnatadi.
 *
 * - Telegram ichida: Telegram temasi va ranglari. Foydalanuvchi ilovada boshqa rejimni tanlasa,
 *   Telegram temasi o'zgarguncha o'sha tanlov saqlanadi.
 * - Brauzer / PWA: saqlangan tanlov, bo'lmasa tizim temasi.
 *
 * Boshlang'ich holat index.html dagi skriptda ham xuddi shu qoida bilan hisoblanadi.
 */
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly THEME_KEY = 'online_shop_theme';
  /** Qiymati "tanlangan:telegramTemasi", masalan "light:dark" */
  private readonly TG_THEME_KEY = 'online_shop_theme_tg';

  private platformId = inject(PLATFORM_ID);
  private tg = inject(TelegramService);

  /** Foydalanuvchi tanlovi; null bo'lsa avtomatik */
  private choice = signal<ThemeMode | null>(null);
  private tgChoiceScheme = signal<ThemeMode | null>(null);
  private systemDark = signal<boolean>(false);
  private appliedTokens: string[] = [];

  readonly isDarkMode = computed<boolean>(() => {
    const choice = this.choice();
    if (this.tg.isMiniApp()) {
      const scheme = this.tg.colorScheme();
      return (choice && this.tgChoiceScheme() === scheme ? choice : scheme) === 'dark';
    }
    return choice ? choice === 'dark' : this.systemDark();
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.initTheme();
      effect(() => this.dropStaleTelegramChoice());
      effect(() => this.apply());
    }
  }

  toggleTheme(): void {
    this.setTheme(this.isDarkMode() ? 'light' : 'dark');
  }

  setTheme(mode: ThemeMode): void {
    this.choice.set(mode);
    if (this.tg.isMiniApp()) {
      const scheme = this.tg.colorScheme();
      this.tgChoiceScheme.set(scheme);
      this.write(this.TG_THEME_KEY, `${mode}:${scheme}`);
    } else {
      this.write(this.THEME_KEY, mode);
    }
  }

  private initTheme(): void {
    if (this.tg.isMiniApp()) {
      const [mode, scheme] = (this.read(this.TG_THEME_KEY) ?? '').split(':');
      this.choice.set(this.parse(mode));
      this.tgChoiceScheme.set(this.parse(scheme));
      return;
    }

    this.choice.set(this.parse(this.read(this.THEME_KEY)));
    const query = window.matchMedia?.('(prefers-color-scheme: dark)');
    this.systemDark.set(!!query?.matches);
    query?.addEventListener?.('change', e => this.systemDark.set(e.matches));
  }

  /** Telegram temasi almashgach eski tanlov bekor bo'ladi va qaytib tiklanmaydi */
  private dropStaleTelegramChoice(): void {
    if (this.tg.isMiniApp() && this.choice() && this.tgChoiceScheme() !== this.tg.colorScheme()) {
      this.choice.set(null);
      this.write(this.TG_THEME_KEY, '');
    }
  }

  private apply(): void {
    const isDark = this.isDarkMode();
    const inTelegram = this.tg.isMiniApp();
    const root = document.documentElement;

    root.classList.toggle('dark-theme', isDark);
    document.body.classList.toggle('dark-theme', isDark);

    // Telegram ranglari faqat rejim Telegramnikiga mos bo'lsa qo'llanadi
    const useTelegramColors = inTelegram && isDark === (this.tg.colorScheme() === 'dark');
    const tokens = useTelegramColors ? telegramPalette(this.tg.themeParams(), isDark) : {};

    this.appliedTokens.forEach(name => root.style.removeProperty(name));
    this.appliedTokens = Object.keys(tokens);
    this.appliedTokens.forEach(name => root.style.setProperty(name, tokens[name]));

    const styles = getComputedStyle(root);
    const chrome = styles.getPropertyValue('--bg-chrome').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chrome);
    if (inTelegram) {
      this.tg.setChromeColors(styles.getPropertyValue('--bg-main').trim());
    }
  }

  private parse(value: string | null | undefined): ThemeMode | null {
    return value === 'dark' || value === 'light' ? value : null;
  }

  // Ba'zi WebView'larda localStorage yopiq bo'lishi mumkin
  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Tanlov faqat joriy sessiyada amal qiladi
    }
  }
}
