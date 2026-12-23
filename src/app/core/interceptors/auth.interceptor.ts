import {
  HttpContextToken,
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStateService } from '../services/auth-state.service';
import { TokenRefreshService } from '../services/token-refresh.service';

export const RETRIED_WITH_REFRESH = new HttpContextToken<boolean>(() => false);

const AUTH_NO_REFRESH_PATHS = [
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/confirmemail',
  '/auth/forgotpassword',
  '/auth/resetpassword',
  '/auth/telegramauth',
  '/auth/telegram-login',
  '/auth/telegram-miniapp',
  '/auth/logout'
];

export function isAuthNoRefreshUrl(url: string): boolean {
  const lower = (url || '').split('?')[0].toLowerCase();
  return AUTH_NO_REFRESH_PATHS.some(path => lower.endsWith(path) || lower.includes(`${path}/`));
}

function isApiRequest(url: string): boolean {
  if (!url) return false;
  if (url.startsWith(environment.apiUrl)) return true;
  // Relative URLs (e.g. /api/...) belong to this app; external origins (https://...) do not receive our JWT
  return !/^https?:\/\//i.test(url);
}

function cloneWithBearer(req: HttpRequest<unknown>, token: string | null, markRetried: boolean): HttpRequest<unknown> {
  let nextContext = req.context;
  if (markRetried) {
    nextContext = nextContext.set(RETRIED_WITH_REFRESH, true);
  }

  let nextHeaders = req.headers;
  if (token) {
    nextHeaders = nextHeaders.set('Authorization', `Bearer ${token}`);
  }

  return req.clone({
    headers: nextHeaders,
    context: nextContext
  });
}

function handleReactive401(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  sentToken: string | null,
  authState: AuthStateService,
  tokenRefresh: TokenRefreshService,
  err: unknown
): Observable<HttpEvent<unknown>> {
  if (
    err instanceof HttpErrorResponse &&
    err.status === 401 &&
    !isAuthNoRefreshUrl(req.url) &&
    !req.context.get(RETRIED_WITH_REFRESH) &&
    authState.hasRefreshToken()
  ) {
    return from(tokenRefresh.refreshSingleFlight(sentToken)).pipe(
      switchMap(newToken => next(cloneWithBearer(req, newToken, true))),
      catchError(refreshErr => throwError(() => refreshErr))
    );
  }

  return throwError(() => err);
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url)) {
    return next(req);
  }

  const authState = inject(AuthStateService);
  const tokenRefresh = inject(TokenRefreshService);

  // /auth/login, /auth/refresh, /auth/logout va boshqa auth endpointlar hech qachon refresh sikliga kirmaydi
  if (isAuthNoRefreshUrl(req.url)) {
    const token = authState.token();
    if (token && !req.headers.has('Authorization') && req.url.toLowerCase().includes('/auth/logout')) {
      return next(cloneWithBearer(req, token, false));
    }
    return next(req);
  }

  const customAuthHeader = req.headers.has('Authorization');

  // Proaktiv yangilash: refresh token bor bo'lsa va access token yo'q/muddati 1 daqiqa ichida tugasa
  if (
    !customAuthHeader &&
    authState.hasRefreshToken() &&
    authState.isAccessTokenExpiredOrExpiringSoon(60_000) &&
    !req.context.get(RETRIED_WITH_REFRESH)
  ) {
    const staleToken = authState.token();
    // Vaqtinchalik xatoda (internet, 5xx) ochiq sahifalar va offline kesh ishlayversin deb so'rov eski token
    // bilan ketadi. Unga 401 kelsa, sessiya o'chib ketmasligi uchun refresh xatosini qaytaramiz.
    const refreshed = tokenRefresh.refreshSingleFlight(staleToken).then(
      token => ({ token, refreshErr: null as unknown }),
      refreshErr => {
        if (refreshErr?._refreshSessionHandled) throw refreshErr;
        return { token: staleToken, refreshErr };
      }
    );
    return from(refreshed).pipe(
      switchMap(({ token, refreshErr }) =>
        next(cloneWithBearer(req, token, true)).pipe(
          catchError(err => throwError(() => (refreshErr && err?.status === 401 ? refreshErr : err)))
        )
      )
    );
  }

  const currentToken = authState.token();
  const outgoingReq = !customAuthHeader && currentToken
    ? cloneWithBearer(req, currentToken, false)
    : req;

  return next(outgoingReq).pipe(
    catchError(err => handleReactive401(outgoingReq, next, currentToken, authState, tokenRefresh, err))
  );
};
