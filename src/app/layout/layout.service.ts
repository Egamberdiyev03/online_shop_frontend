import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { IsActiveMatchOptions } from '@angular/router';
import { AuthStateService } from '../core/services/auth-state.service';
import { CurierService } from '../core/services/curier.service';
import { TelegramService } from '../core/services/telegram.service';
import { NavIconName } from './nav-icon/nav-icon.component';

export interface NavItem {
  path: string;
  label: string;
  icon: NavIconName;
  /** Faqat aynan shu manzilda faol ko'rinadi */
  exact?: boolean;
  showCartCount?: boolean;
}

/**
 * Filtr va sahifa parametrlari (?categoryId=...) faol havolani o'chirib qo'ymasin.
 * Obyektlar o'zgarmas bo'lishi shart: har renderda yangi obyekt berilsa, routerLinkActive cheksiz yangilanadi.
 */
const SUBSET_PATH: IsActiveMatchOptions = {
  paths: 'subset',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored'
};
const EXACT_PATH: IsActiveMatchOptions = { ...SUBSET_PATH, paths: 'exact' };

/** Ekran kengligi va rolga qarab ilova qobig'ining ko'rinishi (faqat UI holati). */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private authState = inject(AuthStateService);
  private curierService = inject(CurierService);
  private tg = inject(TelegramService);

  private isDesktop = signal(false);

  /** Mijoz va mehmonlar uchun keng, moslashuvchan qobiq (kuryer va adminlar o'z ko'rinishida qoladi) */
  isCustomerShell = computed(() => !this.authState.isAdminRole() && !this.authState.isCurier());

  /** Kompyuterda havolalar yuqori panelda. Telegram ichida yuqori panel yo'q, shuning uchun pastki menyu qoladi. */
  hasDesktopHeader = computed(() => this.isDesktop() && this.isCustomerShell() && !this.tg.isMiniApp());

  navItems = computed<NavItem[]>(() => {
    if (this.authState.isCurier()) {
      const profile: NavItem = { path: '/profile', label: 'Profil', icon: 'profile' };
      if (this.curierService.myProfile()?.isActive === false) return [profile];
      return [
        { path: '/curier/dashboard', label: 'Kabinet', icon: 'dashboard' },
        { path: '/curier/deliveries', label: 'Yetkazma', icon: 'delivery' },
        profile
      ];
    }

    if (this.authState.isAdminRole()) {
      const items: NavItem[] = [
        { path: '/orders', label: 'Buyurtmalar', icon: 'orders' },
        { path: '/admin', label: 'Admin', icon: 'admin', exact: true },
        { path: '/profile', label: 'Profil', icon: 'profile' }
      ];
      return this.authState.userRole() === 'BranchAdmin'
        ? items
        : [{ path: '/products', label: 'Bosh sahifa', icon: 'home', exact: true }, ...items];
    }

    const isAuthenticated = this.authState.isAuthenticated();
    return [
      { path: '/products', label: 'Bosh sahifa', icon: 'home', exact: true },
      { path: '/orders', label: 'Buyurtmalar', icon: 'orders' },
      { path: '/cart', label: 'Savat', icon: 'cart', showCartCount: true },
      {
        path: isAuthenticated ? '/profile' : '/login',
        label: isAuthenticated ? 'Profil' : 'Kirish',
        icon: 'profile'
      }
    ];
  });

  activeOptions(item: NavItem): IsActiveMatchOptions {
    return item.exact ? EXACT_PATH : SUBSET_PATH;
  }

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;

    const query = window.matchMedia('(min-width: 769px)');
    const update = () => this.isDesktop.set(query.matches);
    update();
    query.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', update));
  }
}
