import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, ViewTransitionInfo } from '@angular/router';

/** iOS chetdan surish kabi imo-ishorada brauzer o'zi animatsiya qiladi, ikkinchisi kerak emas */
let browserAnimatedBack = false;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', e => {
    browserAnimatedBack = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
  }, { capture: true });
}

function deepest(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  while (route.firstChild) route = route.firstChild;
  return route;
}

function pathOf(route: ActivatedRouteSnapshot): string {
  return deepest(route).pathFromRoot.flatMap(r => r.url).map(segment => segment.path).join('/');
}

/** Sahifa almashganda yo'nalishni belgilaydi. Filtr yoki sahifa raqami o'zgarsa animatsiya bo'lmaydi. */
export function onPageTransition({ transition, from, to }: ViewTransitionInfo): void {
  const isBack = inject(Router).getCurrentNavigation()?.trigger === 'popstate';

  if (
    pathOf(from) === pathOf(to) ||
    (isBack && browserAnimatedBack) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    transition.ready.catch(() => {}); // bekor qilingan animatsiya xato emas
    transition.skipTransition();
    return;
  }

  document.documentElement.dataset['nav'] = isBack ? 'back' : deepest(to).data['showBack'] ? 'forward' : 'tab';
}
