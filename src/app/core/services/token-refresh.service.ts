import { Injectable, inject } from '@angular/core';
import { HttpBackend, HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, firstValueFrom, map, catchError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponseDto, LogoutDto, RefreshTokenDto } from '../models/auth.model';
import { ResponseModel, isErrorResponse, unwrapOrThrow } from '../models/response.model';
import { AuthStateService } from './auth-state.service';
import { NotificationService } from './notification.service';

const REFRESH_TIMEOUT_MS = 20_000;
const REFRESH_LOCK = 'online_shop_refresh';
const REJECTED_STATUSES = [400, 401, 403, 404];
const REJECTED_STATUS_NAMES = ['badrequest', 'unauthorized', 'forbidden', 'notfound'];

/** Server refresh tokenni aniq rad etdi. Tarmoq xatosi, timeout va 5xx bunga kirmaydi. */
class RefreshRejectedError extends Error {}

/**
 * TokenRefreshService — single-flight refresh va interceptor'larsiz raw logout chaqiruvi.
 *
 * HttpBackend'dan foydalanishi sababli:
 * 1) authInterceptor <-> AuthService o'rtasida NG0200 circular DI yuzaga kelmaydi.
 * 2) /auth/refresh va /auth/logout so'rovlari 401 interceptor sikliga tushmaydi.
 */
@Injectable({
  providedIn: 'root'
})
export class TokenRefreshService {
  private rawHttp = new HttpClient(inject(HttpBackend));
  private authState = inject(AuthStateService);
  private notification = inject(NotificationService);
  private router = inject(Router);

  private readonly authBaseUrl = `${environment.apiUrl}/auth`;
  private inFlightRefreshPromise: Promise<string> | null = null;

  /**
   * Bir vaqtda bir nechta 401 yoki proaktiv tekshiruv kelganda faqat BITTA
   * /auth/refresh so'rovi yuboradi; qolganlari o'sha natijani kutadi.
   */
  refreshSingleFlight(failedAccessToken?: string | null): Promise<string> {
    const currentToken = this.authState.token();

    // Boshqa parallel so'rov allaqachon tokenni yangilab ulgurgan bo'lsa (late-arriving 401),
    // qayta /auth/refresh yubormaymiz — aks holda rotation tokeni qayta ishlatilib sessiya uziladi.
    if (failedAccessToken !== undefined && currentToken && currentToken !== failedAccessToken) {
      return Promise.resolve(currentToken);
    }

    if (this.inFlightRefreshPromise) {
      return this.inFlightRefreshPromise;
    }

    const rt = this.authState.refreshToken();
    if (!rt) {
      if (!this.authState.currentUser()) {
        return Promise.reject(Object.assign(new Error('Sessiya mavjud emas'), { _refreshSessionHandled: true }));
      }
      const err = this.handleRefreshFailure(new Error('Refresh token mavjud emas'));
      return Promise.reject(err);
    }

    const epochAtStart = this.authState.getSessionEpoch();

    this.inFlightRefreshPromise = this.withCrossTabLock(() => this.refreshOnce(currentToken, epochAtStart))
      .catch(err => {
        throw this.handleRefreshFailure(err, epochAtStart);
      })
      .finally(() => {
        this.inFlightRefreshPromise = null;
      });

    return this.inFlightRefreshPromise;
  }

  /** Bir martalik refresh tokenni ikki tab bir vaqtda ishlatmasligi uchun navbat */
  private async withCrossTabLock(refresh: () => Promise<string>): Promise<string> {
    if (typeof navigator === 'undefined' || !navigator.locks) return refresh();
    return await navigator.locks.request(REFRESH_LOCK, refresh);
  }

  private async refreshOnce(staleToken: string | null, epochAtStart: number): Promise<string> {
    // Navbat kutilayotganda boshqa tab tokenni yangilab qo'ygan bo'lishi mumkin
    const alreadyRefreshed = this.adoptTokenFromOtherTab(staleToken, epochAtStart);
    if (alreadyRefreshed) return alreadyRefreshed;

    try {
      const auth = await this.requestRefresh(this.authState.refreshToken()!);
      // Javob kutilayotganda boshqa tabda chiqilgan bo'lsa, sessiyani qayta tiklamaymiz
      this.authState.syncFromStorage();
      this.assertSameSession(epochAtStart);
      // Yangi access va bir martalik rotated refresh tokenni darhol saqlash
      this.authState.saveSession(auth);
      return auth.token;
    } catch (err) {
      if (err instanceof RefreshRejectedError) {
        // Tokenni boshqa tab ishlatib bo'lgan bo'lsa, uning natijasi saqlanishini qisqa kutamiz
        await new Promise(resolve => setTimeout(resolve, 300));
        const fromOtherTab = this.adoptTokenFromOtherTab(staleToken, epochAtStart);
        if (fromOtherTab) return fromOtherTab;
      }
      throw err;
    }
  }

  private adoptTokenFromOtherTab(staleToken: string | null, epochAtStart: number): string | null {
    this.authState.syncFromStorage();
    this.assertSameSession(epochAtStart);
    const token = this.authState.token();
    return token && token !== staleToken && !this.authState.isAccessTokenExpiredOrExpiringSoon() ? token : null;
  }

  private assertSameSession(epochAtStart: number): void {
    if (this.authState.getSessionEpoch() !== epochAtStart) {
      throw new Error('Sessiya bekor qilingan.');
    }
  }

  private requestRefresh(refreshToken: string): Promise<AuthResponseDto & { refreshToken: string }> {
    const payload: RefreshTokenDto = { refreshToken };
    return firstValueFrom(
      this.rawHttp.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(`${this.authBaseUrl}/refresh`, payload).pipe(
        timeout(REFRESH_TIMEOUT_MS),
        map(res => {
          if (this.isRejected(res)) throw new RefreshRejectedError('Refresh token rad etildi.');
          const auth = unwrapOrThrow(res, "Sessiyani yangilab bo'lmadi.");
          if (!auth?.token || !auth.refreshToken) {
            throw new Error("Refresh javobi noto'g'ri.");
          }
          return { ...auth, refreshToken: auth.refreshToken };
        }),
        catchError(err => {
          if (err instanceof HttpErrorResponse && REJECTED_STATUSES.includes(err.status)) {
            throw new RefreshRejectedError('Refresh token rad etildi.');
          }
          throw err;
        })
      )
    );
  }

  /** Backend xatoni HTTP 200 ichidagi statusCode orqali ham qaytarishi mumkin */
  private isRejected(res: unknown): boolean {
    if (!isErrorResponse(res)) return false;
    const status = (res as ResponseModel<unknown>).statusCode;
    return (
      REJECTED_STATUSES.includes(Number(status)) ||
      REJECTED_STATUS_NAMES.includes(String(status).trim().toLowerCase())
    );
  }

  /**
   * Logout paytida serverdagi refresh tokenni bekor qilish (xato bo'lsa ham oqim to'xtamaydi).
   */
  revokeOnLogout(refreshToken: string | null, accessToken?: string | null): Observable<void> {
    if (!refreshToken) {
      return of(undefined);
    }

    const payload: LogoutDto = { refreshToken };
    let headers = new HttpHeaders();
    if (accessToken) {
      headers = headers.set('Authorization', `Bearer ${accessToken}`);
    }

    return this.rawHttp.post<unknown>(`${this.authBaseUrl}/logout`, payload, { headers }).pipe(
      timeout(4000),
      map(() => undefined),
      catchError(() => of(undefined))
    );
  }

  private handleRefreshFailure(err: any, epochAtStart?: number): any {
    // Internet uzilishi yoki server xatosi: sessiya saqlanadi, keyingi so'rov yangilashni qayta urinadi
    const sessionChanged = epochAtStart !== undefined && this.authState.getSessionEpoch() !== epochAtStart;
    if (epochAtStart !== undefined && !sessionChanged && !(err instanceof RefreshRejectedError)) {
      return err;
    }

    const stillSameSession = !sessionChanged;

    if (stillSameSession) {
      this.authState.clearSession();
      this.notification.warning('Sessiya muddati tugadi. Qayta kiring.', 'Avtorizatsiya xatosi');
      if (!this.router.url.startsWith('/login')) {
        this.router.navigate(['/login']);
      }
    }

    if (err && typeof err === 'object') {
      err._refreshSessionHandled = true;
      return err;
    }
    return { error: err, _refreshSessionHandled: true };
  }
}
