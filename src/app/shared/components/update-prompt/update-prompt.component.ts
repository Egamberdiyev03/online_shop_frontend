import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { PwaService } from '../../../core/services/pwa.service';

/** Yangi versiya tayyor bo'lganda chiqadigan karta. Sahifa faqat foydalanuvchi rozi bo'lsa yangilanadi. */
@Component({
  selector: 'app-update-prompt',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <section class="update-card" role="status" aria-label="Yangilanish">
        <p class="update-text">
          <strong>Yangi versiya tayyor</strong>
          <span>Yangilash bir necha soniya oladi.</span>
        </p>
        <button type="button" class="btn btn-ghost" (click)="visible.set(false)">Keyinroq</button>
        <button type="button" class="btn btn-primary" [attr.aria-busy]="updating()" [disabled]="updating()" (click)="update()">
          Yangilash
        </button>
      </section>
    }
  `,
  styles: [`
    .update-card {
      position: fixed;
      top: calc(var(--app-header-height, 0px) + var(--space-2));
      left: 0;
      right: 0;
      z-index: 1001;
      width: min(calc(100% - 1.5rem), 440px);
      margin-inline: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--space-2);
      padding: var(--space-3);
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
      animation: update-in var(--duration-base) var(--ease-out);
    }

    .update-text {
      flex: 1 1 100%;
      display: flex;
      flex-direction: column;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }

    .update-text strong {
      font-size: 0.9375rem;
      color: var(--text-main);
    }

    .btn {
      min-height: var(--touch-target);
      padding-inline: 0.875rem;
    }

    @media (min-width: 480px) {
      .update-text { flex: 1 1 0; }
    }

    @keyframes update-in {
      from { opacity: 0; transform: translateY(-12px); }
    }

    @media (prefers-reduced-motion: reduce) {
      .update-card { animation: none; }
    }
  `]
})
export class UpdatePromptComponent {
  private pwa = inject(PwaService);

  visible = linkedSignal(() => this.pwa.hasUpdate());
  updating = signal(false);

  async update(): Promise<void> {
    this.updating.set(true);
    await this.pwa.applyUpdate();
    this.updating.set(false);
  }
}
