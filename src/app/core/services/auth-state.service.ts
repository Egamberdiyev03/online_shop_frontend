import { Injectable, signal, computed } from '@angular/core';
import { AuthResponseDto, DecodedJwtToken } from '../models/auth.model';
import { Customer } from '../models/customer.model';

/**
 * AuthStateService — sessiya va tokenlarni boshqarish.
 *
 * Xavfsizlik qarori (saqlash joyi):
 * - Loyiha sof client-side Angular SPA + Telegram Mini App bo'lib, backend JWT va
 *   bir martalik (rotated) refreshToken'ni JSON body orqali qaytaradi (HttpOnly cookie
 *   endpointlari mavjud emas).
 * - Shu sababli localStorage'dan voz kechib, tokenlar va foydalanuvchi sessiyasi
 *   sessionStorage'da saqlanadi:
 *   1) Brauzer tab/Mini App WebView yopilganda avtomatik tozalanadi (umumiy qurilmalarda
 *      7 kunlik refreshToken doimiy saqlanib qolish xavfini kamaytiradi).
 *   2) Har bir tab alohida izolyatsiyalangan bo'lgani uchun bir martalik (rotation)
 *      refreshToken'ni parallel tablar o'rtasida bexosdan qayta ishlatib qo'yish xavfi yo'q.
 *   3) F5 / sahifa yangilanganda sessiya saqlanib qoladi va Angular guardlari sinxron ishlaydi.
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
  }

  getSessionEpoch(): number {
    return this.sessionEpoch;
  }

  private readSession(key: string): string | null {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeSession(key: string, value: string): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.setItem(key, value);
    } catch {}
  }

  private removeSession(key: string): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {}
  }

  private clearLegacyLocalAuth(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(this.TOKEN_KEY);
      window.localStorage.removeItem(this.REFRESH_TOKEN_KEY);
      window.localStorage.removeItem(this.USER_KEY);
      window.localStorage.removeItem(this.CUSTOMER_ID_KEY);
      window.localStorage.removeItem(this.ADMIN_MODE_KEY);
    } catch {}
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
    this.clearLegacyLocalAuth();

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

    this.clearLegacyLocalAuth();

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
      this.writeSession(this.REFRESH_TOKEN_KEY, auth.refreshToken);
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
    this.token.set(null);
    this.refreshToken.set(null);
    this.currentUser.set(null);
    this.currentCustomer.set(null);

    this.removeSession(this.TOKEN_KEY);
    this.removeSession(this.REFRESH_TOKEN_KEY);
    this.removeSession(this.USER_KEY);
    this.removeSession(this.CUSTOMER_ID_KEY);
    this.removeSession(this.ADMIN_MODE_KEY);
    this.clearLegacyLocalAuth();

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
