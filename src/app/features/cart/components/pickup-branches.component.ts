import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CompanyBranch } from '../../../core/models/company-branch.model';

/** Buyurtma olinadigan filial(lar) ro'yxati. */
@Component({
  selector: 'app-pickup-branches',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ul *ngIf="branches.length > 0; else noBranches">
      <li *ngFor="let branch of branches">
        <div class="info">
          <strong>{{ branch.name }}</strong>
          <span>{{ branch.address }}</span>
          <a *ngIf="branch.phoneNumber" [href]="'tel:' + branch.phoneNumber">{{ branch.phoneNumber }}</a>
        </div>
        <button type="button" [attr.aria-label]="branch.name + ': xaritada ko\\'rish'" (click)="openMap.emit(branch)">Xaritada</button>
      </li>
    </ul>
    <ng-template #noBranches>
      <p>Buyurtma mahsulot joylashgan filialga yuboriladi.</p>
    </ng-template>
  `,
  styles: [`
    ul {
      display: grid;
      gap: 0.5rem;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.25rem 0.5rem 0.875rem;
      border-radius: var(--radius-lg);
      background: var(--bg-subtle);
    }
    .info {
      flex: 1;
      min-width: 0;
      display: grid;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }
    .info strong {
      font-size: 0.9375rem;
      color: var(--text-main);
    }
    .info a {
      justify-self: start;
      padding: 0.25rem 0;
      font-weight: 600;
      color: var(--primary-text);
    }
    button {
      flex: none;
      min-height: 44px;
      padding: 0 0.625rem;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--primary-text);
    }
    p {
      font-size: 0.875rem;
      color: var(--text-muted);
    }
  `]
})
export class PickupBranchesComponent {
  @Input() branches: CompanyBranch[] = [];
  @Output() openMap = new EventEmitter<CompanyBranch>();
}
