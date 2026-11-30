import { Injectable, inject } from '@angular/core';
import { HttpBackend, HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, firstValueFrom, map, catchError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponseDto, LogoutDto, RefreshTokenDto } from '../models/auth.model';
import { ResponseModel, unwrapOrThrow } from '../models/response.model';
import { AuthStateService } from './auth-state.service';
import { NotificationService } from './notification.service';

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
    const payload: RefreshTokenDto = { refreshToken: rt };

    this.inFlightRefreshPromise = firstValueFrom(
      this.rawHttp.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(
        `${this.authBaseUrl}/refresh`,
        payload
      ).pipe(
        map(res => unwrapOrThrow(res, "Sessiyani yangilab bo'lmadi.")),
        map(auth => {
          if (!auth || !auth.token || !auth.refreshToken) {
            throw new Error("Refresh javobi noto'g'ri.");
          }
          if (this.authState.getSessionEpoch() !== epochAtStart) {
            throw new Error('Sessiya bekor qilingan.');
          }
          // Yangi access va bir martalik rotated refresh tokenni darhol saqlash
          this.authState.saveSession(auth);
          return auth.token;
        })
      )
    )
      .catch(err => {
        throw this.handleRefreshFailure(err, epochAtStart);
      })
      .finally(() => {
        this.inFlightRefreshPromise = null;
      });

    return this.inFlightRefreshPromise;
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
    const stillSameSession = epochAtStart === undefined || this.authState.getSessionEpoch() === epochAtStart;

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
