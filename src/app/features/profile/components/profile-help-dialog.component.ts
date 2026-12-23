import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogDirective } from '../../../shared/directives/dialog.directive';
import { LineIconComponent } from '../../../shared/icons/line-icon.component';

/** Yordam va qo'llab-quvvatlash oynasi. */
@Component({
  selector: 'app-profile-help-dialog',
  standalone: true,
  imports: [DialogDirective, LineIconComponent],
  template: `
    <div class="modal-overlay" (click)="dismiss.emit()">
      <div class="modal-content" appDialog aria-labelledby="profileHelpTitle" (dialogClose)="dismiss.emit()" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3 class="modal-title" id="profileHelpTitle">Yordam va qo'llab-quvvatlash</h3>
          <button type="button" class="btn btn-icon close" aria-label="Yopish" (click)="dismiss.emit()">
            <app-line-icon name="close" [size]="20" />
          </button>
        </div>
        <div class="modal-body">
          <p>Buyurtmalar, to'lovlar yoki texnik savollar bo'yicha operatorimiz bilan bog'lanishingiz mumkin.</p>
          <div class="contact">
            <strong>&#64;{{ username }}</strong>
            <button type="button" class="btn btn-ghost" (click)="copy.emit()">
              <app-line-icon [name]="copied ? 'check' : 'copy'" [size]="16" />
              <span aria-live="polite">{{ copied ? 'Nusxalandi' : 'Nusxalash' }}</span>
            </button>
          </div>
          <p class="hours">Ish vaqti: har kuni, 09:00 – 21:00</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" (click)="dismiss.emit()">Yopish</button>
          <button type="button" class="btn btn-primary" (click)="openTelegram.emit()">
            <app-line-icon name="send" />
            Telegramda yozish
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay { z-index: 1200; padding: var(--space-4); }
    .modal-content { max-width: 440px; outline: none; }
    .modal-header { padding: var(--space-3) var(--space-3) var(--space-3) var(--space-5); }
    .modal-title { font-size: var(--text-lg); line-height: var(--leading-tight); }
    .close { color: var(--text-muted); }

    .modal-body {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      font-size: var(--text-sm);
      color: var(--text-main);
    }

    .contact {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
      border-radius: var(--radius-md);
      background: var(--bg-subtle);
    }

    .hours { color: var(--text-muted); }
    .modal-footer { gap: var(--space-2); background: var(--bg-card); }
    .btn { min-height: var(--touch-target); }

    @media (max-width: 768px) {
      .modal-overlay { padding: 0 !important; }
      .modal-footer { padding-bottom: calc(var(--space-4) + var(--safe-bottom)) !important; }
    }
  `]
})
export class ProfileHelpDialogComponent {
  @Input() username = '';
  @Input() copied = false;
  @Output() dismiss = new EventEmitter<void>();
  @Output() copy = new EventEmitter<void>();
  @Output() openTelegram = new EventEmitter<void>();
}
