import { Component, ElementRef, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Karta orqali to'lov: karta raqami va chek yuklash. */
@Component({
  selector: 'app-card-payment',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="step">
      <span class="num" aria-hidden="true">1</span>
      <div class="content">
        <p *ngIf="amount !== null; else amountPending"><b>{{ amount | number:'1.0-0' }} so'm</b>ni shu kartaga o'tkazing (HUMO / UZCARD)</p>
        <ng-template #amountPending><p>To'lanadigan aniq summa yetkazish manzili tanlangach chiqadi</p></ng-template>
        <div class="card-row">
          <strong>9860 3501 2345 6789</strong>
          <button type="button" class="link" aria-label="Karta raqamini nusxalash" (click)="copyCard.emit('9860350123456789')">Nusxalash</button>
        </div>
      </div>
    </div>

    <div class="step">
      <span class="num" aria-hidden="true">2</span>
      <div class="content">
        <p>To'lov chekini yuklang</p>
        <input
          #fileInput
          type="file"
          hidden
          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
          (click)="fileInput.value = ''"
          (change)="fileSelected.emit($event)"
        />
        <button *ngIf="!file" type="button" class="upload" (click)="fileInput.click()">
          <strong>Chekni tanlash</strong>
          <small>JPG, PNG yoki PDF, 5 MB gacha</small>
        </button>
        <div *ngIf="file" class="file">
          <img *ngIf="preview" [src]="preview" alt="Yuklangan chek" width="44" height="44" />
          <span class="file-name">{{ file.name }}</span>
          <button type="button" class="link" [attr.aria-label]="file.name + ': chekni olib tashlash'" (click)="removeFile.emit($event)">O'chirish</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: grid;
      gap: 1rem;
    }
    .step {
      display: flex;
      gap: 0.75rem;
    }
    .num {
      flex: none;
      width: 24px;
      height: 24px;
      display: grid;
      place-items: center;
      font-size: 0.8125rem;
      font-weight: 700;
      border-radius: 50%;
      background: var(--bg-subtle);
    }
    .content {
      flex: 1;
      min-width: 0;
    }
    p {
      margin-bottom: 0.5rem;
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    p b {
      color: var(--text-main);
    }
    .card-row,
    .file {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 52px;
      padding: 0.25rem 0.25rem 0.25rem 0.875rem;
      border-radius: var(--radius-lg);
      background: var(--bg-subtle);
    }
    .card-row strong {
      font-size: 1rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .link {
      flex: none;
      min-height: 44px;
      padding: 0 0.625rem;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--primary-text);
    }
    .upload {
      width: 100%;
      min-height: 64px;
      padding: 0.625rem;
      border: 1.5px dashed var(--primary);
      border-radius: var(--radius-lg);
      color: var(--primary-text);
    }
    .upload strong,
    .upload small {
      display: block;
    }
    .upload small {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .file img {
      flex: none;
      width: 44px;
      height: 44px;
      object-fit: cover;
      border-radius: var(--radius-md);
    }
    .file-name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.875rem;
      font-weight: 600;
    }
  `]
})
export class CardPaymentComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Yetkazish bilan birga to'lanadigan summa; hali noma'lum bo'lsa null */
  @Input() amount: number | null = null;
  @Input() file: File | null = null;
  @Input() preview: string | null = null;
  @Output() copyCard = new EventEmitter<string>();
  @Output() fileSelected = new EventEmitter<Event>();
  @Output() removeFile = new EventEmitter<Event>();

  @ViewChild('fileInput') private fileInput?: ElementRef<HTMLInputElement>;

  /** Pastki tugma bosilganda: bo'lim ko'rinmasa unga olib boradi, ko'rinsa fayl tanlashni ochadi. */
  promptReceipt(visibleBottom: number): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    if (rect.top >= 0 && rect.bottom <= visibleBottom) {
      this.fileInput?.nativeElement.click();
      return;
    }
    this.host.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
