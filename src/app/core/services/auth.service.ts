import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, switchMap, of, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  RegisterDto,
  LoginDto,
  ConfirmEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  AuthResponseDto,
  TelegramLoginCodeDto,
  TelegramMiniAppDto
} from '../models/auth.model';
import { ResponseModel, unwrapResult, isErrorResponse } from '../models/response.model';
import { AuthStateService } from './auth-state.service';
import { TokenRefreshService } from './token-refresh.service';
import { CartService } from './cart.service';
import { NotificationService } from './notification.service';


@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private authState = inject(AuthStateService);
  private tokenRefresh = inject(TokenRefreshService);
  private cartService = inject(CartService);
  private router = inject(Router);
  private notification = inject(NotificationService);

  private apiUrl = `${environment.apiUrl}/Auth`;
  private isLoggingOut = false;

  /**
   * Foydalanuvchini ro'yxatdan o'tkazish va tasdiqlash kodini yuborish
   */
  register(dto: RegisterDto): Observable<{ message: string }> {
    return this.http.post<ResponseModel<string> | any>(`${this.apiUrl}/Register`, dto).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (resp.statusCode && resp.statusCode >= 400) {
            throw new Error(resp.message || "Ro'yxatdan o'tishda xatolik yuz berdi.");
          }
        }
        const message = res?.message || res?.result || "Ro'yxatdan o'tish muvaffaqiyatli! Emailingizga tasdiqlash kodi yuborildi.";
        return { message };
      })
    );
  }

  /**
   * 6 xonali OTP kod orqali emailni tasdiqlash va tizimga avtomatik kirish
   */
  confirmEmail(dto: ConfirmEmailDto): Observable<AuthResponseDto> {
    return this.http.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(`${this.apiUrl}/ConfirmEmail`, dto).pipe(
      map(res => this.extractAuthResponse(res, "Tasdiqlash kodi noto'g'ri yoki muddati o'tgan.")),
      switchMap(auth => this.completeAuthSession(auth, `Xush kelibsiz, ${auth.name}! Email tasdiqlandi.`))
    );
  }

  /**
   * Telegram orqali olingan bir martalik maxsus kod orqali tizimga kirish
   */
  telegramLoginByCode(code: string): Observable<AuthResponseDto> {
    const payload: TelegramLoginCodeDto = { code };
    return this.http.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(`${this.apiUrl}/telegram-login`, payload).pipe(
      map(res => this.extractAuthResponse(res, "Kirish havolasi yaroqsiz yoki muddati tugagan.")),
      switchMap(auth => this.completeAuthSession(auth, `Xush kelibsiz, ${auth.name}! Telegram orqali muvaffaqiyatli kirdingiz.`))
    );
  }

  telegramMiniAppLogin(initData: string): Observable<AuthResponseDto> {
    const payload: TelegramMiniAppDto = { initData };
    return this.http.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(`${this.apiUrl}/telegram-miniapp`, payload).pipe(
      map(res => this.extractAuthResponse(res, "Telegram orqali kirib bo'lmadi.")),
      switchMap(auth => this.completeAuthSession(auth))
    );
  }

  /**
   * Email va parol orqali tizimga kirish
   */
  login(dto: LoginDto): Observable<AuthResponseDto> {
    return this.http.post<ResponseModel<AuthResponseDto> | AuthResponseDto>(`${this.apiUrl}/Login`, dto).pipe(
      map(res => this.extractAuthResponse(res, "Email yoki parol noto'g'ri.")),
      switchMap(auth => this.completeAuthSession(auth, `Xush kelibsiz, ${auth.name}!`))
    );
  }

  private extractAuthResponse(res: ResponseModel<AuthResponseDto> | AuthResponseDto, fallbackError: string): AuthResponseDto {
    if (res && typeof res === 'object') {
      const resp = res as any;
      if (isErrorResponse(resp)) {
        throw new Error(resp.message || fallbackError);
      }
      if (resp.result === null && resp.message) {
        throw new Error(resp.message);
      }
    }
    const auth = unwrapResult(res);
    if (!auth || !auth.token) {
      throw new Error(fallbackError);
    }
    return auth;
  }

  private completeAuthSession(auth: AuthResponseDto, welcomeMessage?: string): Observable<AuthResponseDto> {
    this.authState.saveSession(auth);
    if (welcomeMessage) {
      this.notification.success(welcomeMessage);
    }
    if (auth.userId) {
      return this.cartService.syncGuestCartToUser(auth.userId).pipe(
        map(() => auth),
        catchError(() => of(auth))
      );
    }
    return of(auth);
  }

  /**
   * Parolni tiklash uchun emailga tasdiqlash kodini yuborish
   */
  forgotPassword(dto: ForgotPasswordDto): Observable<{ message: string }> {
    return this.http.post<ResponseModel<string> | any>(`${this.apiUrl}/ForgotPassword`, dto).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (resp.statusCode && resp.statusCode >= 400) {
            throw new Error(resp.message || "Emailga kod yuborishda xatolik yuz berdi.");
          }
        }
        const message = res?.message || res?.result || "Emailingizga tasdiqlash kodi yuborildi.";
        return { message };
      })
    );
  }

  /**
   * 6 xonali kod va yangi parol orqali parolni yangilash
   */
  resetPassword(dto: ResetPasswordDto): Observable<{ message: string }> {
    return this.http.post<ResponseModel<string> | any>(`${this.apiUrl}/ResetPassword`, dto).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (resp.statusCode && resp.statusCode >= 400) {
            throw new Error(resp.message || "Parolni yangilashda xatolik yuz berdi.");
          }
        }
        const message = res?.message || res?.result || "Parolingiz muvaffaqiyatli yangilandi.";
        return { message };
      })
    );
  }

  /**
   * Tizimdan chiqish:
   * 1) Avval /api/auth/logout ga refreshToken yuboriladi (xato bo'lsa ham davom etadi)
   * 2) Lokal tokenlar, savat va sessiya tozalanadi
   * 3) /login sahifasiga yo'naltiriladi
   */
  logout(): void {
    if (this.isLoggingOut) return;
    this.isLoggingOut = true;

    const userName = this.authState.userName();
    const refreshToken = this.authState.refreshToken();
    const accessToken = this.authState.token();

    const finishLogout = () => {
      this.authState.clearSession();
      this.cartService.clearLocalCart();
      this.isLoggingOut = false;
      this.notification.info(`Xayr, ${userName}. Tizimdan muvaffaqiyatli chiqdingiz.`);
      this.router.navigate(['/login']);
    };

    this.tokenRefresh.revokeOnLogout(refreshToken, accessToken).subscribe({
      next: () => finishLogout(),
      error: () => finishLogout()
    });
  }
}
