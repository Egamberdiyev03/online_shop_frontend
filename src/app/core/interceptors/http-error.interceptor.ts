import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';
import { AuthStateService } from '../services/auth-state.service';
import { Router } from '@angular/router';
import { isAuthNoRefreshUrl } from './auth.interceptor';

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);
  const authState = inject(AuthStateService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Refresh muvaffaqiyatsizligi allaqachon qayta ishlangan bo'lsa, qayta toast/redirect qilmaymiz
      if ((error as any)?._refreshSessionHandled) {
        return throwError(() => error);
      }

      let errorMessage = 'Server bilan aloqada xatolik yuz berdi.';
      let errorTitle = `Xatolik (${error.status || 'Tarmoq'})`;

      // 401 Unauthorized (auth endpointlari tashqarisida va refresh yordam bermagan holatda)
      if (error.status === 401) {
        if (isAuthNoRefreshUrl(req.url)) {
          // Login / OTP / Telegram / Refresh / Logout xatolarini component/service o'zi qayta ishlaydi
          return throwError(() => error);
        }

        errorMessage = 'Sessiya muddati tugadi. Qayta kiring.';
        errorTitle = 'Avtorizatsiya xatosi';

        authState.clearSession();
        notificationService.warning(errorMessage, errorTitle);
        if (!router.url.startsWith('/login')) {
          router.navigate(['/login']);
        }
        return throwError(() => error);
      }

      // 403 Forbidden - ruxsat yo'q
      if (error.status === 403) {
        const backendMsg = typeof error.error === 'string'
          ? error.error
          : error.error?.message;
        errorMessage = backendMsg || 'Sizda bu amalni bajarish uchun ruxsat yo\'q.';
        errorTitle = 'Ruxsat rad etildi';
        notificationService.warning(errorMessage, errorTitle);
        return throwError(() => error);
      }

      // 404 Not Found - service layer handle qiladi
      if (error.status === 404) {
        console.warn(`404 Not Found: ${req.url}`);
        return throwError(() => error);
      }

      // 500 Server Error
      if (error.status >= 500) {
        errorMessage = 'Serverda ichki xatolik yuz berdi. Iltimos, keyinroq urinib ko\'ring.';
        errorTitle = 'Server xatosi';
        notificationService.error(errorMessage, errorTitle);
        return throwError(() => error);
      }

      // 0 - Tarmoq xatosi
      if (error.status === 0) {
        errorMessage = 'Serverga ulanib bo\'lmadi. Internet aloqangizni tekshiring.';
        errorTitle = 'Ulanish xatosi';
        notificationService.error(errorMessage, errorTitle);
        return throwError(() => error);
      }

      // Boshqa xatolar uchun server xabarini olish
      if (error.status === 413) {
        // nginx matn o'rniga HTML sahifa qaytaradi
        errorMessage = 'Rasm yoki fayl hajmi juda katta. Kichikroq faylni tanlang.';
        errorTitle = 'Hajmi juda katta';
      } else if (error.error) {
        if (typeof error.error === 'string') {
          errorMessage = error.error;
        } else if (error.error.message) {
          errorMessage = error.error.message;
        } else if (error.error.errors) {
          const validationErrors = Object.values(error.error.errors).flat().join(', ');
          errorMessage = validationErrors || errorMessage;
        }
      }

      notificationService.error(errorMessage, errorTitle);
      return throwError(() => error);
    })
  );
};
