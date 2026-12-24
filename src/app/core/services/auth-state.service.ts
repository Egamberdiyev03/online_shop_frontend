import { Injectable, signal, computed } from '@angular/core';
import { AuthResponseDto, DecodedJwtToken } from '../models/auth.model';
import { Customer } from '../models/customer.model';

/**
 * AuthStateService — sessiya va tokenlarni boshqarish.
 *
 * Saqlash joyi:
 * - Brauzer va o'rnatilgan PWA: localStorage. Ilova yopilib qayta ochilganda ham sessiya
 *   saqlanadi va refresh token muddati tugaguncha foydalanuvchi qayta login qilmaydi.
 * - Telegram Mini App: sessionStorage. U yerda har ochilishda initData orqali avtomatik kiriladi,
 *   doimiy saqlash esa Telegram akkaunti almashtirilganda eski foydalanuvchini qoldirib qo'yardi.
 * - localStorage barcha tablar uchun umumiy, shuning uchun boshqa tabdagi o'zgarish
 *   `storage` hodisasi orqali shu tabga ham o'tkaziladi.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthStateService {
  private readonly TOKEN_KEY = 'online_shop_token';
  private readonly REFRESH_TOKEN_KEY = 'online_shop_refresh_token';
  private readonly USER_KEY = 'online_shop_user';
  private readonly CUSTOMER_ID_KEY = 'online_shop_active_customer_id';
  private readonly ADMIN_MODE_KEY = 'online_shop_admin_mode';

  private readonly sessionKeys = [
    this.TOKEN_KEY,
    this.REFRESH_TOKEN_KEY,
    this.USER_KEY,
    this.CUSTOMER_ID_KEY,
    this.ADMIN_MODE_KEY
  ];

  // Signallardan oldin turishi shart: ularning boshlang'ich qiymati shu yerdan o'qiladi
  private readonly store: Storage | null = this.openStore();
  // Xotiraga yozib bo'lmasa (masalan, joy tugagan), bo'sh xotirani "chiqib ketilgan" deb tushunmaslik uchun
  private isPersisted = !!this.readSession(this.REFRESH_TOKEN_KEY);
  private syncTimer: ReturnType<typeof setTimeout> | null = null;

  // Har safar clearSession() chaqirilganda oshiriladi — in-flight refresh logout'ni bekor qilmasligi uchun
  private sessionEpoch = 0;

  // Core signals
  token = signal<string | null>(this.getInitialToken());
  refreshToken = signal<string | null>(this.getInitialRefreshToken());
  currentUser = signal<AuthResponseDto | null>(this.getInitialUser());
  currentCustomerId = signal<number>(this.getInitialCustomerId());
  currentCustomer = signal<Customer | null>(null);
  isAdminMode = signal<boolean>(this.getInitialAdminMode());

  // Computed state
  hasRefreshToken = computed(() => !!this.refreshToken());
  isAuthenticated = computed(() => (!!this.token() || !!this.refreshToken()) && !!this.currentUser());
  userRole = computed(() => this.currentUser()?.role || null);
  userName = computed(() => this.currentUser()?.name || 'Mijoz');
  userEmail = computed(() => this.currentUser()?.email || '');

  isSuperAdmin = computed(() => this.userRole() === 'SuperAdmin');
  isCompanyAdmin = computed(() => this.userRole() === 'CompanyAdmin');
  isBranchManager = computed(() => this.userRole() === 'BranchManager' || this.userRole() === 'BranchAdmin');
  isCurier = computed(() => this.userRole() === 'Curier');
  isCustomer = computed(() => this.userRole() === 'Customer' || (!this.isAdminRole() && !this.isSuperAdmin() && !this.isCurier()));

  // SuperAdmin, CompanyAdmin, BranchManager/BranchAdmin rollari
  isAdminRole = computed(() => {
    const role = this.userRole();
    return role === 'SuperAdmin' || role === 'CompanyAdmin' || role === 'BranchManager' || role === 'BranchAdmin';
  });

  /**
   * Analitikani ko'rish ruxsati tekshiruvi:
   * Faqat SuperAdmin, CompanyAdmin va BranchManager ko'rishi mumkin.
   */
  canViewAnalytics = computed(() => {
    if (!this.isAuthenticated()) return false;
    const role = this.userRole();
    return role === 'SuperAdmin' || role === 'CompanyAdmin' || role === 'BranchManager' || role === 'BranchAdmin';
  });

  /** Kuryer arizalarini ko'rish, tasdiqlash va rad etish: SuperAdmin, BranchManager, BranchAdmin */
  canManageCurierApplications = computed(() => this.isSuperAdmin() || this.isBranchManager());

  hasAnyRole(roles: string[]): boolean {
    const current = this.userRole();
    return current ? roles.includes(current) : false;
  }

  // Savat va savatga qo'shish faqat oddiy mijozlar uchun (adminlar va kuryerlar xarid qilmaydi)
  canUseCart = computed(() => {
    if (this.isAdminRole() || this.isAdminMode() || this.isCurier()) {
      return false;
    }
    return true;
  });

  userCompanyId = computed(() => this.currentUser()?.companyId || null);
  userBranchId = computed(() => this.currentUser()?.companyBranchId || null);

  canViewBranchDetails(branch: { id: number; companyId?: number } | null | undefined): boolean {
    if (!branch || !this.isAuthenticated()) {
      return false;
    }
    if (this.isSuperAdmin()) {
      return true;
    }
    if (this.isCompanyAdmin()) {
      const myCompanyId = this.userCompanyId();
      return myCompanyId != null && Number(branch.companyId) === Number(myCompanyId);
    }
    if (this.isBranchManager()) {
      const myBranchId = this.userBranchId();
      return myBranchId != null && Number(branch.id) === Number(myBranchId);
    }
    return false;
  }

  constructor() {
    this.syncSessionOnStartup();
    this.listenToOtherTabs();
  }

  getSessionEpoch(): number {
    return this.sessionEpoch;
  }

  private openStore(): Storage | null {
    if (typeof window === 'undefined') return null;
    try {
      const isMiniApp =
        !!(window as any).Telegram?.WebApp?.initData || window.location.hash.includes('tgWebAppData=');
      if (isMiniApp) return window.sessionStorage;

      this.moveSessionToLocalStorage();
      return window.localStorage;
    } catch {
      return null;
    }
  }

  /** Oldingi versiyada kirgan foydalanuvchi yangilanishdan keyin chiqib ketmasligi uchun */
  private moveSessionToLocalStorage(): void {
    const hasOldSession = !!window.sessionStorage.getItem(this.REFRESH_TOKEN_KEY);
    const hasNewSession = !!window.localStorage.getItem(this.REFRESH_TOKEN_KEY);

    if (hasOldSession && !hasNewSession) {
      for (const key of this.sessionKeys) {
        const value = window.sessionStorage.getItem(key);
        if (value !== null) window.localStorage.setItem(key, value);
      }
    }
    this.sessionKeys.forEach(key => window.sessionStorage.removeItem(key));
  }

  private readSession(key: string): string | null {
    try {
      return this.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private writeSession(key: string, value: string): boolean {
    try {
      this.store?.setItem(key, value);
      return !!this.store;
    } catch {
      return false;
    }
  }

  private removeSession(key: string): void {
    try {
      this.store?.removeItem(key);
    } catch {}
  }

  private listenToOtherTabs(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', event => {
      if (event.storageArea !== this.store) return;
      if (event.key !== null && !this.sessionKeys.includes(event.key)) return;
      // Kalitlar ketma-ket yoziladi, hammasi yozilib bo'lgach bir marta o'qiymiz
      if (this.syncTimer) clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => this.syncFromStorage(), 100);
    });
  }

  /**
   * Boshqa tab saqlagan yangi tokenlarni shu tabga oladi.
   * Boshqa tabda chiqilgan yoki akkaunt almashgan bo'lsa, sessionEpoch oshadi va sahifa qayta
   * yuklanadi: eski foydalanuvchi ma'lumotlari ekranda qolmasin.
   */
  syncFromStorage(): void {
    const storedRefreshToken = this.getInitialRefreshToken();
    if (storedRefreshToken === this.refreshToken()) return;

    if (!storedRefreshToken) {
      if (this.isPersisted) {
        this.clearSession();
        window.location.reload();
      }
      return;
    }

    const storedUser = this.getInitialUser();
    if (!storedUser) return;

    const current = this.currentUser();
    if (current && current.userId !== storedUser.userId) {
      this.sessionEpoch++;
      window.location.reload();
      return;
    }
    this.isPersisted = true;
    this.token.set(this.getInitialToken());
    this.refreshToken.set(storedRefreshToken);
    this.currentUser.set(storedUser);
    this.currentCustomerId.set(this.getInitialCustomerId());
    this.isAdminMode.set(this.getInitialAdminMode());
  }

  private getInitialToken(): string | null {
    return this.readSession(this.TOKEN_KEY);
  }

  private getInitialRefreshToken(): string | null {
    return this.readSession(this.REFRESH_TOKEN_KEY);
  }

  private getInitialUser(): AuthResponseDto | null {
    const raw = this.readSession(this.USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  private getInitialCustomerId(): number {
    const saved = this.readSession(this.CUSTOMER_ID_KEY);
    if (saved) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }

  private getInitialAdminMode(): boolean {
    return this.readSession(this.ADMIN_MODE_KEY) === 'true';
  }

  private extractRole(decoded: DecodedJwtToken | null, fallback?: string): string | undefined {
    if (!decoded) return fallback;
    return (
      decoded.role ||
      decoded['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
      fallback
    );
  }

  /**
   * Access token muddati tugagan yoki tez orada (bufferMs ichida) tugashini tekshiradi.
   */
  isAccessTokenExpiredOrExpiringSoon(bufferMs = 60_000): boolean {
    const currentToken = this.token();
    if (!currentToken) return true;

    const now = Date.now();
    const decoded = this.decodeToken(currentToken);
    if (decoded?.exp) {
      return decoded.exp * 1000 <= now + bufferMs;
    }

    const expiresAt = this.currentUser()?.expiresAt;
    if (expiresAt) {
      const normalized = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(expiresAt.trim())
        ? expiresAt.trim()
        : `${expiresAt.trim()}Z`;
      const parsed = Date.parse(normalized);
      if (!isNaN(parsed)) {
        return parsed <= now + bufferMs;
      }
    }

    return false;
  }

  private syncSessionOnStartup(): void {
    const currentToken = this.token();
    const currentRefreshToken = this.refreshToken();

    if (!currentToken && !currentRefreshToken) {
      if (this.currentUser()) {
        this.clearSession();
      }
      return;
    }

    if (currentToken) {
      const decoded = this.decodeToken(currentToken);
      if (decoded) {
        const isExpired = !!(decoded.exp && decoded.exp * 1000 < Date.now());
        // Saqlangan refresh token bo'lsa, access token muddati tugagan bo'lsa ham logout qilmaymiz:
        // birinchi so'rovda interceptor o'zi refresh qiladi.
        if (isExpired && !currentRefreshToken) {
          this.clearSession();
          return;
        }

        const userId = this.extractUserId(decoded);
        if (userId) {
          this.setCustomerId(userId);
        }

        const user = this.currentUser();
        let compId = user?.companyId;
        let branchId = user?.companyBranchId;
        if (compId == null && decoded['companyId']) {
          const parsed = parseInt(decoded['companyId'], 10);
          if (!isNaN(parsed)) compId = parsed;
        }
        if (branchId == null && decoded['companyBranchId']) {
          const parsed = parseInt(decoded['companyBranchId'], 10);
          if (!isNaN(parsed)) branchId = parsed;
        }
        const role = this.extractRole(decoded, user?.role);

        if (user && (user.companyId !== compId || user.companyBranchId !== branchId || (role && user.role !== role))) {
          const updated: AuthResponseDto = {
            ...user,
            role: role || user.role,
            companyId: compId,
            companyBranchId: branchId
          };
          this.currentUser.set(updated);
          this.writeSession(this.USER_KEY, JSON.stringify(updated));
        }

        const effectiveRole = role || user?.role;
        const isAdmin =
          effectiveRole === 'SuperAdmin' ||
          effectiveRole === 'CompanyAdmin' ||
          effectiveRole === 'BranchManager' ||
          effectiveRole === 'BranchAdmin';
        this.isAdminMode.set(isAdmin);
        this.writeSession(this.ADMIN_MODE_KEY, String(isAdmin));
      }
    }
  }

  decodeToken(token: string): DecodedJwtToken | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload) as DecodedJwtToken;
    } catch {
      return null;
    }
  }

  private extractUserId(decoded: DecodedJwtToken): number | null {
    const rawId =
      decoded.nameid ||
      decoded['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] ||
      decoded.sub;
    if (rawId) {
      const parsed = parseInt(rawId, 10);
      return isNaN(parsed) ? null : parsed;
    }
    return null;
  }

  saveSession(auth: AuthResponseDto): void {
    if (!auth || !auth.token) return;

    let userId = auth.userId;
    let companyId = auth.companyId;
    let companyBranchId = auth.companyBranchId;
    let role = auth.role;
    let email = auth.email;

    const decoded = this.decodeToken(auth.token);
    if (decoded) {
      const extractedId = this.extractUserId(decoded);
      if (extractedId) userId = extractedId;
      if (!role) {
        role = this.extractRole(decoded, role) || '';
      }
      if (!email) {
        email =
          decoded.email ||
          decoded['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
          '';
      }
      if (companyId == null && decoded['companyId']) {
        const parsed = parseInt(decoded['companyId'], 10);
        if (!isNaN(parsed)) companyId = parsed;
      }
      if (companyBranchId == null && decoded['companyBranchId']) {
        const parsed = parseInt(decoded['companyBranchId'], 10);
        if (!isNaN(parsed)) companyBranchId = parsed;
      }
    }

    // Token va refreshToken'ni USER_KEY ichida takror saqlamaymiz
    const userMetadata: AuthResponseDto = {
      token: '',
      email: email || '',
      name: auth.name || 'Foydalanuvchi',
      role: role || 'Customer',
      expiresAt: auth.expiresAt || '',
      userId: userId || auth.userId,
      companyId: companyId != null ? companyId : null,
      companyBranchId: companyBranchId != null ? companyBranchId : null
    };

    this.token.set(auth.token);
    this.writeSession(this.TOKEN_KEY, auth.token);

    if (auth.refreshToken) {
      this.refreshToken.set(auth.refreshToken);
      this.isPersisted = this.writeSession(this.REFRESH_TOKEN_KEY, auth.refreshToken);
    } else if (!this.refreshToken()) {
      this.removeSession(this.REFRESH_TOKEN_KEY);
    }

    this.currentUser.set(userMetadata);
    this.writeSession(this.USER_KEY, JSON.stringify(userMetadata));

    if (userId) {
      this.setCustomerId(userId);
    }

    const isAdmin =
      userMetadata.role === 'SuperAdmin' ||
      userMetadata.role === 'CompanyAdmin' ||
      userMetadata.role === 'BranchManager' ||
      userMetadata.role === 'BranchAdmin';
    this.isAdminMode.set(isAdmin);
    this.writeSession(this.ADMIN_MODE_KEY, String(isAdmin));
  }

  clearSession(): void {
    this.sessionEpoch++;
    this.isPersisted = false;
    this.token.set(null);
    this.refreshToken.set(null);
    this.currentUser.set(null);
    this.currentCustomer.set(null);

    this.sessionKeys.forEach(key => this.removeSession(key));

    this.currentCustomerId.set(0);
    this.isAdminMode.set(false);
  }

  setCustomer(customer: Customer): void {
    this.currentCustomer.set(customer);
    this.currentCustomerId.set(customer.id);
    this.writeSession(this.CUSTOMER_ID_KEY, customer.id.toString());
  }

  setCustomerId(id: number): void {
    this.currentCustomerId.set(id);
    this.writeSession(this.CUSTOMER_ID_KEY, id.toString());
  }

  toggleAdminMode(): void {
    const next = !this.isAdminMode();
    this.isAdminMode.set(next);
    this.writeSession(this.ADMIN_MODE_KEY, String(next));
  }
}
