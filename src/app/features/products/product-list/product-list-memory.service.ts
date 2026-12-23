import { Injectable } from '@angular/core';
import { Category } from '../../../core/models/category.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { Product } from '../../../core/models/product.model';

export interface ProductListState {
  products: Product[];
  totalItems: number;
  page: number;
  hasNext: boolean;
  categories: Category[];
  branches: CompanyBranch[];
}

/** Mahsulotdan orqaga qaytganda yuklangan ro'yxat va turgan joy yo'qolmasligi uchun. */
@Injectable({ providedIn: 'root' })
export class ProductListMemoryService {
  /** Narx va qoldiq eskirib qolmasligi uchun shu vaqtdan keyin ro'yxat qayta yuklanadi */
  private static readonly MAX_AGE_MS = 10 * 60 * 1000;

  private saved: { key: string; at: number; state: ProductListState } | null = null;

  save(key: string, state: ProductListState): void {
    this.saved = { key, at: Date.now(), state };
  }

  restore(key: string): ProductListState | null {
    const saved = this.saved;
    this.saved = null;
    if (!saved || saved.key !== key || Date.now() - saved.at > ProductListMemoryService.MAX_AGE_MS) return null;
    return saved.state;
  }
}
