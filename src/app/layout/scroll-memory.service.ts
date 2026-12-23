import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

/**
 * Yangi sahifa tepadan ochiladi, orqaga qaytganda esa avvalgi joy tiklanadi.
 * Ro'yxat ma'lumotlari keyinroq kelgani uchun sahifa yetarlicha uzayguncha kutiladi.
 * Faqat filtr yoki sahifa raqami o'zgarsa, aylantirish holatiga tegilmaydi.
 */
@Injectable({ providedIn: 'root' })
export class ScrollMemoryService {
  private static readonly MAX_WAIT_MS = 3000;

  private router = inject(Router);
  private positions = new Map<number, number>();
  private currentId = 0;
  private currentPath = '';
  private restoredId: number | null = null;
  private stopWaiting: (() => void) | null = null;

  start(): void {
    history.scrollRestoration = 'manual';

    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.stopWaiting?.();
        this.positions.set(this.currentId, window.scrollY);
        this.restoredId = event.restoredState?.navigationId ?? null;
      } else if (event instanceof NavigationEnd) {
        const path = event.urlAfterRedirects.split(/[?#]/)[0];
        const samePage = path === this.currentPath;
        this.currentId = event.id;
        this.currentPath = path;
        if (!samePage) {
          this.scrollTo(this.restoredId === null ? 0 : this.positions.get(this.restoredId) ?? 0);
        }
      }
    });
  }

  private scrollTo(top: number): void {
    window.scrollTo({ top, behavior: 'instant' });
    if (top === 0) return;

    const deadline = performance.now() + ScrollMemoryService.MAX_WAIT_MS;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', stop);
      this.stopWaiting = null;
    };
    const attempt = () => {
      window.scrollTo({ top, behavior: 'instant' });
      if (Math.abs(window.scrollY - top) <= 2 || performance.now() > deadline) {
        stop();
      } else {
        frame = requestAnimationFrame(attempt);
      }
    };

    // Foydalanuvchi o'zi aylantira boshlasa, aralashmaymiz
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('keydown', stop);
    this.stopWaiting = stop;
    frame = requestAnimationFrame(attempt);
  }
}
