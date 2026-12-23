import { AfterViewInit, Directive, ElementRef, EventEmitter, HostListener, OnDestroy, Output, inject } from '@angular/core';

/**
 * Oyna (dialog) uchun klaviatura va ekran o'quvchi qo'llab-quvvatlashi:
 * ochilganda fokus oynaga o'tadi, Tab oynadan chiqmaydi, Esc yopadi,
 * yopilganda fokus oldingi elementga qaytadi.
 */
@Directive({
  selector: '[appDialog]',
  standalone: true,
  host: { role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }
})
export class DialogDirective implements AfterViewInit, OnDestroy {
  @Output() dialogClose = new EventEmitter<void>();

  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private previous = document.activeElement as HTMLElement | null;

  ngAfterViewInit(): void {
    this.el.focus({ preventScroll: true });
  }

  ngOnDestroy(): void {
    if (this.previous?.isConnected) {
      this.previous.focus({ preventScroll: true });
    }
  }

  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.dialogClose.emit();
      return;
    }
    if (event.key !== 'Tab') return;

    const items = Array.from(
      this.el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]')
    ).filter(item => item.offsetParent !== null);
    if (!items.length) return;

    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === this.el)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
