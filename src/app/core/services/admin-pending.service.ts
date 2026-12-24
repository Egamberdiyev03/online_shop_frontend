import { Injectable, inject, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { Payment, PaymentStatus } from '../models/payment.model';
import { AuthStateService } from './auth-state.service';
import { CurierService } from './curier.service';
import { OrderService } from './order.service';
import { PaymentService } from './payment.service';

/** Admin ko'rib chiqishi kerak bo'lgan ishlar. Menyu va boshqaruv paneli bitta so'rovdan foydalanadi */
@Injectable({ providedIn: 'root' })
export class AdminPendingService {
  private authState = inject(AuthStateService);
  private orderService = inject(OrderService);
  private paymentService = inject(PaymentService);
  private curierService = inject(CurierService);

  /** null: hali yuklanmagan, yuklanmay qolgan yoki bu rolga tegishli emas */
  orders = signal<number | null>(null);
  /** Naqd bo'lmagan, cheki tekshirilishi kerak to'lovlar */
  receipts = signal<Payment[] | null>(null);
  curierApplications = signal<number | null>(null);

  private lastFetchAt = 0;
  private lastUser = '';
  private applicationsDenied = false;

  refresh(): void {
    const role = this.authState.userRole();
    const user = `${this.authState.currentUser()?.userId}|${role}`;
    if (user !== this.lastUser) this.reset();
    this.lastUser = user;

    const now = Date.now();
    if (now - this.lastFetchAt < 500) return;
    this.lastFetchAt = now;

    const branchId = this.authState.isBranchManager() ? this.authState.userBranchId() || undefined : undefined;
    this.paymentService.getAllPayments(PaymentStatus.Pending, branchId).pipe(
      catchError(() => of(null))
    ).subscribe(payments => this.receipts.set(payments?.filter(p => p.paymentMethod !== 'Cash') ?? null));

    if (role === 'SuperAdmin' || role === 'CompanyAdmin' || role === 'BranchManager') {
      this.orderService.getAllPaged({ pageNumber: 1, pageSize: 1, filters: { status: 'Pending' } }).pipe(
        catchError(() => of(null))
      ).subscribe(res => this.orders.set(res?.totalCount ?? null));
    }

    if (this.authState.canManageCurierApplications() && !this.applicationsDenied) {
      this.curierService.getPendingApplications(1, 1).pipe(
        catchError(err => {
          // Server bu rolga ruxsat bermasa, har sahifada ogohlantirish chiqmasligi uchun qayta so'ralmaydi
          this.applicationsDenied = err?.status === 403;
          return of(null);
        })
      ).subscribe(res => this.curierApplications.set(res?.totalCount ?? null));
    }
  }

  reset(): void {
    this.orders.set(null);
    this.receipts.set(null);
    this.curierApplications.set(null);
    this.lastFetchAt = 0;
    this.applicationsDenied = false;
  }
}
