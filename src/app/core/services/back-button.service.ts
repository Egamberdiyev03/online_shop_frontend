import { Injectable, inject, signal, OnDestroy } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { TelegramService } from './telegram.service';
import { AuthStateService } from './auth-state.service';

/**
 * Markaziy orqaga navigatsiya va Telegram BackButton boshqaruvi.
 * Route `data: { showBack, title, backFallback }` asosida ishlaydi.
 * Ilova ichida tarix bo'lsa Location.back(), aks holda xavfsiz zaxira sahifaga yo'naltiradi.
 */
@Injectable({
  providedIn: 'root'
})
export class BackButtonService implements OnDestroy {
  private tg = inject(TelegramService);
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private location = inject(Location);
  private authState = inject(AuthStateService);

  private subscription = new Subscription();
  private currentCallback: (() => void) | null = null;
  private historyStack: string[] = [];
  private lastTrigger: 'imperative' | 'popstate' | 'hashchange' = 'imperative';

  private readonly authRoutes = ['/login', '/register', '/confirm-email'];

  showBack = signal<boolean>(false);
  hideBottomNav = signal<boolean>(false);
  pageTitle = signal<string>('');
  fallbackUrl = signal<string>('/products');
  canGoBack = signal<boolean>(false);

  constructor() {
    this.init();
  }

  private init(): void {
    this.subscription.add(
      this.router.events.pipe(
        filter((e): e is NavigationStart | NavigationEnd =>
          e instanceof NavigationStart || e instanceof NavigationEnd
        )
      ).subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.lastTrigger = event.navigationTrigger || 'imperative';
          return;
        }
        const url = event.urlAfterRedirects || event.url;
        this.recordHistory(url);
        this.syncRouteState();
      })
    );

    this.historyStack = [];
    this.canGoBack.set(false);
    this.syncRouteState();
  }

  private isAuthUrl(url: string): boolean {
    const path = url.split('?')[0].split('#')[0];
    return this.authRoutes.some(r => path === r || path.startsWith(`${r}/`));
  }

  private recordHistory(url: string): void {
    const clean = url || '/products';

    // Foydalanuvchi tizimga kirgan bo'lsa, auth sahifalarini tarixda saqlamaymiz
    if (this.authState.isAuthenticated() && !this.isAuthUrl(clean)) {
      this.historyStack = this.historyStack.filter(item => !this.isAuthUrl(item));
    }

    if (this.lastTrigger === 'popstate') {
      const idx = this.historyStack.lastIndexOf(clean);
      if (idx >= 0) {
        this.historyStack = this.historyStack.slice(0, idx + 1);
      } else if (this.historyStack.length > 1) {
        this.historyStack.pop();
      } else {
        this.historyStack = [clean];
      }
    } else {
      const last = this.historyStack[this.historyStack.length - 1];
      if (last !== clean) {
        this.historyStack.push(clean);
        if (this.historyStack.length > 50) {
          this.historyStack = this.historyStack.slice(-50);
        }
      }
    }

    this.canGoBack.set(this.historyStack.length > 1);
  }

  private getDeepestRouteData(): Record<string, any> {
    let route: ActivatedRoute | null = this.activatedRoute.root;
    let merged: Record<string, any> = {};

    while (route) {
      if (route.snapshot?.data) {
        merged = { ...merged, ...route.snapshot.data };
      }
      route = route.firstChild;
    }

    return merged;
  }

  private syncRouteState(): void {
    const data = this.getDeepestRouteData();
    const shouldShow = data['showBack'] === true;

    this.showBack.set(shouldShow);
    this.hideBottomNav.set(data['hideBottomNav'] === true);
    this.pageTitle.set(typeof data['title'] === 'string' ? data['title'] : '');
    this.fallbackUrl.set(typeof data['backFallback'] === 'string' && data['backFallback']
      ? data['backFallback']
      : this.getDefaultFallbackUrl()
    );

    if (this.tg.isMiniApp()) {
      if (shouldShow) {
        this.showTelegramBackButton();
      } else {
        this.hideTelegramBackButton();
      }
    }
  }

  private getDefaultFallbackUrl(): string {
    if (this.authState.isCurier()) return '/curier/dashboard';
    if (this.authState.userRole() === 'BranchAdmin') return '/admin';
    return '/products';
  }

  private readonly authRequiredPrefixes = [
    '/profile',
    '/cart',
    '/payments',
    '/notifications',
    '/curier',
    '/admin',
    '/customers',
    '/analytics'
  ];

  private isAuthRequiredUrl(url: string): boolean {
    const path = url.split('?')[0].split('#')[0];
    return this.authRequiredPrefixes.some(p => path === p || path.startsWith(`${p}/`));
  }

  goBack(explicitFallback?: string): void {
    this.tg.hapticImpact('light');

    if (this.historyStack.length > 1) {
      this.location.back();
      return;
    }

    let target = explicitFallback || this.fallbackUrl() || this.getDefaultFallbackUrl();
    if (!this.authState.isAuthenticated() && this.isAuthRequiredUrl(target)) {
      target = '/products';
    }
    this.router.navigateByUrl(target);
  }

  private showTelegramBackButton(): void {
    this.clearTelegramCallback();
    this.currentCallback = () => this.goBack();
    this.tg.showBackButton(this.currentCallback);
  }

  private hideTelegramBackButton(): void {
    this.clearTelegramCallback();
    this.tg.hideBackButton();
  }

  private clearTelegramCallback(): void {
    if (this.currentCallback) {
      this.tg.hideBackButton();
      this.currentCallback = null;
    }
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
    this.clearTelegramCallback();
  }
}
