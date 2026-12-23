import { DestroyRef, Directive, ElementRef, effect, inject, input, output } from '@angular/core';

/** Element ekranga yaqinlashganda yoki undan uzoqlashganda xabar beradi. */
@Directive({
  selector: '[appNearViewport]',
  standalone: true
})
export class NearViewportDirective {
  /** Ekran chetidan necha piksel narida "yaqin" hisoblanadi */
  margin = input(0, { alias: 'appNearViewport' });
  /** Qiymat o'zgarsa qayta tekshiriladi: yangi mahsulotlar qo'shilgach ham element yaqin qolgan bo'lishi mumkin */
  recheck = input<unknown>();
  nearChange = output<boolean>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let observer: IntersectionObserver | undefined;

    effect(() => {
      this.recheck();
      observer?.disconnect();
      observer = new IntersectionObserver(
        entries => this.nearChange.emit(entries[entries.length - 1].isIntersecting),
        { rootMargin: `${this.margin()}px 0px` }
      );
      observer.observe(element);
    });

    inject(DestroyRef).onDestroy(() => observer?.disconnect());
  }
}
