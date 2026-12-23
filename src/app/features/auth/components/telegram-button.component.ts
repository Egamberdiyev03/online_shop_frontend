import { Component, Input } from '@angular/core';

/** Telegram bot orqali kirish tugmasi: kirish va ro'yxatdan o'tish sahifalari uchun umumiy */
@Component({
  selector: 'app-telegram-button',
  standalone: true,
  template: `
    <a href="https://t.me/XalqBozor_bot?start=auth" target="_blank" rel="noopener" class="btn btn-telegram btn-block">
      <svg class="tg-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.19-.08-.05-.19-.02-.27 0-.12.03-1.99 1.27-5.63 3.73-.53.36-1.02.54-1.45.53-.48-.01-1.4-.27-2.09-.49-.84-.27-1.51-.42-1.45-.89.03-.25.38-.51 1.07-.78 4.19-1.82 6.99-3.03 8.4-3.61 1.68-.7 2.86-.91 3.55-.64.39.15.6.46.58.65z"/>
      </svg>
      <span>{{ label }}</span>
    </a>
    <p class="tg-caption">{{ caption }}</p>
  `,
  styles: [`
    :host { display: block; }
    .tg-caption { margin-bottom: 0 !important; }
  `]
})
export class TelegramButtonComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) caption!: string;
}
