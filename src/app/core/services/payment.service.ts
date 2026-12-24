import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, forkJoin, from, of, switchMap, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Payment,
  PaymentStatus,
  parsePaymentStatus,
  CreatePaymentDto,
  RejectPaymentDto,
  PaymentListItem,
  PaymentDetails,
  PaymentSummary,
  PaymentFilter,
  PagedResult,
  PagedQuery
} from '../models/payment.model';
import { prepareReceiptForUpload } from '../utils/image.utils';
import { appendPagedParams } from '../utils/pagination.utils';
import { CurierCashSummaryDto, HandOverCashDto } from '../models/curier.model';
import { ResponseModel, unwrapResult, unwrapOrThrow } from '../models/response.model';
import { AuthStateService } from './auth-state.service';
import { OrderService } from './order.service';
import { CustomerService } from './customer.service';
import { CompanyService } from './company.service';
import { Order } from '../models/order.model';
import { Customer } from '../models/customer.model';
import { CompanyBranch } from '../models/company-branch.model';
import { Company } from '../models/company.model';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private http = inject(HttpClient);
  private authState = inject(AuthStateService);
  private orderService = inject(OrderService);
  private customerService = inject(CustomerService);
  private companyService = inject(CompanyService);

  private apiUrl = `${environment.apiUrl}/Payment`;

  // 1. Chek rasmini serverga yuklash (fayl orqali)
  uploadReceipt(file: File): Observable<string> {
    return from(prepareReceiptForUpload(file)).pipe(
      switchMap(prepared => {
        const formData = new FormData();
        formData.append('file', prepared, prepared.name);
        return this.http.post<ResponseModel<string> | string>(`${this.apiUrl}/upload-receipt`, formData);
      }),
      map(res => {
        const unwrapped = unwrapOrThrow(res as any, 'Chek rasmini yuklashda xatolik');
        return typeof unwrapped === 'string' ? unwrapped : (res as any)?.data || '';
      })
    );
  }

  public normalizePayment(p: any): Payment {
    if (!p) return p;
    return {
      ...p,
      status: parsePaymentStatus(p.status)
    };
  }

  public normalizePayments(payments: any[]): Payment[] {
    return (payments || []).map(p => this.normalizePayment(p));
  }

  // 2. To'lov yaratish (mijoz chek yuboradi; userId va amount backendda olinadi)
  createPayment(dto: CreatePaymentDto): Observable<Payment> {
    const payload: CreatePaymentDto = {
      orderId: dto.orderId,
      paymentMethod: dto.paymentMethod,
      ...(dto.chekUrl ? { chekUrl: dto.chekUrl } : {}),
      ...(dto.transactionNote ? { transactionNote: dto.transactionNote } : {})
    };
    return this.http.post<ResponseModel<Payment> | Payment>(`${this.apiUrl}/create`, payload).pipe(
      map(res => this.normalizePayment(unwrapOrThrow(res, 'To\'lov yaratishda xatolik')))
    );
  }

  // 3. Buyurtma bo'yicha to'lov ma'lumotini olish
  getPaymentByOrderId(orderId: number): Observable<Payment | null> {
    return this.http.get<ResponseModel<Payment> | Payment>(`${this.apiUrl}/get-by-order/${orderId}`).pipe(
      map(res => this.normalizePayment(unwrapResult(res)) || null),
      catchError(() => of(null))
    );
  }

  // 3.1. Foydalanuvchi to'lovlarini olish (pagination bilan) - N+1 muammosini hal qiladi
  getPaymentsByUserId(
    pageNumber: number = 1,
    pageSize: number = 10,
    extraQuery: Omit<PagedQuery, 'pageNumber' | 'pageSize'> = {}
  ): Observable<PagedResult<Payment>> {
    const params = appendPagedParams(new HttpParams(), {
      ...extraQuery,
      pageNumber,
      pageSize
    }, 10);

    return this.http.get<ResponseModel<PagedResult<Payment>>>(
      `${this.apiUrl}/get-by-user`,
      { params }
    ).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          const safeSize = data.pageSize || pageSize;
          const total = data.totalCount ?? data.items.length;
          return {
            ...data,
            items: this.normalizePayments(data.items),
            totalPages: data.totalPages || Math.ceil(total / safeSize) || 1
          };
        }
        return { items: [], totalCount: 0, pageNumber, pageSize, totalPages: 0, hasPreviousPage: false, hasNextPage: false };
      }),
      catchError(() => of({ items: [], totalCount: 0, pageNumber, pageSize, totalPages: 0, hasPreviousPage: false, hasNextPage: false }))
    );
  }

  // 4. Barcha to'lovlar (raw API)
  getAllPayments(status?: PaymentStatus, branchId?: number): Observable<Payment[]> {
    let url = `${this.apiUrl}/get-all`;
    const params: string[] = [];
    if (status !== undefined && status !== null) {
      params.push(`status=${status}`);
    }
    if (branchId !== undefined && branchId !== null) {
      params.push(`branchId=${branchId}`);
    }
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }

    return this.http.get<ResponseModel<Payment[]> | Payment[]>(url).pipe(
      map(res => this.normalizePayments(unwrapResult(res))),
      catchError(() => of([]))
    );
  }

  // 5. Admin to'lovni tasdiqlashi (raw API) - adminId backendda tokendan olinadi
  confirmPayment(paymentId: number, _adminId?: number): Observable<Payment> {
    return this.http.post<ResponseModel<Payment> | Payment>(
      `${this.apiUrl}/confirm/${paymentId}`,
      null
    ).pipe(
      map(res => this.normalizePayment(unwrapOrThrow(res, 'To\'lovni tasdiqlashda xatolik')))
    );
  }

  // 6. Admin to'lovni rad etishi (raw API) - adminId backendda tokendan olinadi
  rejectPayment(dto: RejectPaymentDto, _adminId?: number): Observable<Payment> {
    return this.http.post<ResponseModel<Payment> | Payment>(
      `${this.apiUrl}/reject`,
      dto
    ).pipe(
      map(res => this.normalizePayment(unwrapOrThrow(res, 'To\'lovni rad etishda xatolik')))
    );
  }

  // 7. Qulay confirm(id) - adminId backendda tokendan olinadi
  confirm(id: number): Observable<Payment> {
    return this.confirmPayment(id);
  }

  // 8. Qulay reject(id, reason) - adminId backendda tokendan olinadi
  reject(id: number, reason: string): Observable<Payment> {
    return this.rejectPayment({ paymentId: id, reason });
  }

  // Mijoz uchun o'z to'lovlarini olish - OPTIMIZED: 1 ta so'rov (N+1 muammo hal qilindi)
  getCustomerPayments(customerId: number): Observable<{ payments: Payment[]; orders: Order[] }> {
    // Parallel: to'lovlar va buyurtmalarni bir vaqtda olish
    return forkJoin({
      paymentsResult: this.getPaymentsByUserId(1, 50),
      orders: this.orderService.getByCustomerId(customerId).pipe(catchError(() => of([] as Order[])))
    }).pipe(
      map(({ paymentsResult, orders }) => ({
        payments: paymentsResult.items || [],
        orders: orders || []
      }))
    );
  }

  // Filial mudiri uchun o'z filiali buyurtmalari bo'yicha to'lovlarni olish (Payment/get-all 403 xato bermasligi uchun)
  // TAKLIF: Backend OrderDto ichiga PaymentDto qo'shilsa, alohida so'rovlar kerak bo'lmaydi
  getBranchPayments(branchId: number): Observable<{ payments: Payment[]; orders: Order[] }> {
    return this.orderService.getOrdersByBranchId(branchId).pipe(
      catchError(() => of([] as Order[])),
      switchMap(orders => {
        const orderList = Array.isArray(orders) ? orders : [];
        if (orderList.length === 0) {
          return of({ payments: [] as Payment[], orders: [] as Order[] });
        }

        // 1. Agar backend Order ichida payment qaytargan bo'lsa, alohida so'rovlar kerak emas
        const ordersWithPayment = orderList.filter(o => o.payment);
        if (ordersWithPayment.length > 0) {
          const payments = ordersWithPayment.map(o => this.normalizePayment(o.payment));
          return of({ payments, orders: orderList });
        }

        // 2. Aks holda, har bir order uchun payment olish (N so'rov)
        const paymentObservables = orderList.map(o =>
          this.getPaymentByOrderId(o.id).pipe(catchError(() => of(null)))
        );
        return forkJoin(paymentObservables).pipe(
          map(results => {
            const payments = (results || []).filter((p): p is Payment => p !== null && p !== undefined);
            return { payments, orders: orderList };
          })
        );
      })
    );
  }

  // 9. Filtr va sahifalash bilan to'lovlar ro'yxatini olish (Admin va Customer uchun)
  getPayments(filter: PaymentFilter): Observable<PagedResult<PaymentListItem>> {
    const isSuperOrCompanyAdmin = this.authState.isSuperAdmin() || this.authState.isCompanyAdmin();
    const isCustomer = this.authState.isCustomer() || (!this.authState.isAdminRole() && !this.authState.isSuperAdmin());
    const isBranchManager = this.authState.isBranchManager();
    const currentUserId = this.authState.currentCustomerId() || this.getCurrentUserId();
    const userBranchId = this.authState.userBranchId();

    const data$ = isCustomer
      ? this.getCustomerPayments(currentUserId).pipe(
          map(({ payments, orders }) => ({
            payments,
            orders,
            customers: [] as Customer[]
          }))
        )
      : (isBranchManager && userBranchId)
      ? this.getBranchPayments(userBranchId).pipe(
          map(({ payments, orders }) => ({
            payments,
            orders,
            customers: [] as Customer[]
          }))
        )
      : forkJoin({
          payments: this.getAllPayments(),
          orders: this.orderService.getAll().pipe(catchError(() => of([] as Order[]))),
          customers: isSuperOrCompanyAdmin
            ? this.customerService.fetchAllBatched().pipe(catchError(() => of([] as Customer[])))
            : of([] as Customer[])
        });

    return forkJoin({
      baseData: data$,
      branches: this.companyService.getAllBranches().pipe(catchError(() => of([] as CompanyBranch[]))),
      companies: this.companyService.getAllCompanies().pipe(catchError(() => of([] as Company[])))
    }).pipe(
      map(({ baseData, branches, companies }) => {
        const { payments, orders, customers } = baseData;
        const orderMap = new Map<number, Order>();
        orders.forEach(o => orderMap.set(o.id, o));

        const customerMap = new Map<number, Customer>();
        customers.forEach(c => customerMap.set(c.id, c));

        const branchMap = new Map<number, CompanyBranch>();
        branches.forEach(b => branchMap.set(b.id, b));

        const companyMap = new Map<number, Company>();
        companies.forEach(c => companyMap.set(c.id, c));

        // Enriched list
        let items: PaymentListItem[] = payments.map(p => {
          const ord = orderMap.get(p.orderId);
          const cust = ord 
            ? (customerMap.get(ord.customerId) || (isCustomer && this.authState.currentUser() ? {
                id: ord.customerId,
                name: this.authState.userName(),
                email: this.authState.userEmail(),
                phoneNumber: '',
                address: '',
                location: ''
              } as Customer : undefined))
            : undefined;
          const br = ord ? branchMap.get(ord.companyBranchId) : undefined;
          const comp = br?.companyId ? companyMap.get(br.companyId) : undefined;
          const confirmedUser = p.confirmedByUserId ? customerMap.get(p.confirmedByUserId) : undefined;

          return {
            id: p.id,
            orderId: p.orderId,
            amount: p.amount,
            status: p.status,
            createdAt: p.createdAt,
            paymentMethod: p.paymentMethod,
            chekUrl: p.chekUrl,
            transactionNote: p.transactionNote,
            customerName: cust?.name,
            customerPhone: cust?.phoneNumber,
            customerEmail: cust?.email,
            customerId: ord?.customerId,
            branchId: ord?.companyBranchId,
            branchName: br?.name,
            companyId: br?.companyId,
            companyName: comp?.name,
            confirmedAt: p.confirmedAt,
            confirmedByUserId: p.confirmedByUserId,
            confirmedByName: confirmedUser?.name,
            rejectionReason: p.rejectionReason
          };
        });

        // 1. Role-based scoping
        const userRole = this.authState.userRole();
        const userCompanyId = this.authState.userCompanyId();
        const userBranchId = this.authState.userBranchId();
        const currentUserId = this.authState.currentCustomerId() || this.getCurrentUserId();

        if (this.authState.isCustomer() || (!this.authState.isAdminRole() && !this.authState.isSuperAdmin())) {
          // Oddiy mijoz faqat o'z to'lovlarini ko'radi
          items = items.filter(i => i.customerId === currentUserId);
        } else if (this.authState.isBranchManager()) {
          // Filial mudiri faqat o'z filiali to'lovlarini ko'radi
          if (userBranchId) {
            items = items.filter(i => i.branchId === userBranchId);
          }
        } else if (this.authState.isCompanyAdmin()) {
          // Kompaniya admini faqat o'z kompaniyasiga tegishli filiallar to'lovlarini ko'radi
          if (userCompanyId) {
            items = items.filter(i => i.companyId === userCompanyId);
          }
        }

        // 2. Apply filters
        // Status filter
        if (filter.status !== undefined && filter.status !== null && (filter.status as any) !== '') {
          const stNum = Number(filter.status);
          items = items.filter(i => i.status === stNum);
        }

        // Branch filter
        if (filter.branchId) {
          items = items.filter(i => i.branchId === Number(filter.branchId));
        }

        // Company filter
        if (filter.companyId) {
          items = items.filter(i => i.companyId === Number(filter.companyId));
        }

        // Date range
        if (filter.dateFrom) {
          const from = new Date(filter.dateFrom).getTime();
          items = items.filter(i => new Date(i.createdAt).getTime() >= from);
        }
        if (filter.dateTo) {
          const toDate = new Date(filter.dateTo);
          toDate.setHours(23, 59, 59, 999);
          const toTime = toDate.getTime();
          items = items.filter(i => new Date(i.createdAt).getTime() <= toTime);
        }

        // Search query
        if (filter.search && filter.search.trim()) {
          const term = filter.search.trim().toLowerCase();
          items = items.filter(i =>
            i.id.toString().includes(term) ||
            i.orderId.toString().includes(term) ||
            (i.customerName && i.customerName.toLowerCase().includes(term)) ||
            (i.customerPhone && i.customerPhone.toLowerCase().includes(term)) ||
            (i.branchName && i.branchName.toLowerCase().includes(term)) ||
            (i.amount && i.amount.toString().includes(term)) ||
            (i.transactionNote && i.transactionNote.toLowerCase().includes(term))
          );
        }

        // 3. Sorting
        const sortBy = filter.sortBy || 'createdAt';
        const sortDirection = filter.sortDirection || 'desc';

        items.sort((a, b) => {
          let aVal: any = a[sortBy as keyof PaymentListItem];
          let bVal: any = b[sortBy as keyof PaymentListItem];

          if (sortBy === 'createdAt') {
            aVal = new Date(aVal || 0).getTime();
            bVal = new Date(bVal || 0).getTime();
          } else if (sortBy === 'amount') {
            aVal = Number(aVal || 0);
            bVal = Number(bVal || 0);
          } else {
            aVal = String(aVal || '').toLowerCase();
            bVal = String(bVal || '').toLowerCase();
          }

          if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
          if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
          return 0;
        });

        // 4. Pagination
        const totalCount = items.length;
        const pageNumber = Math.max(1, filter.pageNumber || 1);
        const pageSize = Math.max(1, filter.pageSize || 10);
        const totalPages = Math.ceil(totalCount / pageSize) || 1;
        const startIndex = (pageNumber - 1) * pageSize;
        const paginatedItems = items.slice(startIndex, startIndex + pageSize);

        return {
          items: paginatedItems,
          totalCount,
          pageNumber,
          pageSize,
          totalPages,
          hasPreviousPage: pageNumber > 1,
          hasNextPage: pageNumber < totalPages
        };
      })
    );
  }

  // 10. To'lov tafsiloti (Order, Customer, Branch, Timeline ma'lumotlari bilan)
  getPaymentById(id: number): Observable<PaymentDetails | null> {
    const isSuperOrCompanyAdmin = this.authState.isSuperAdmin() || this.authState.isCompanyAdmin();
    const isCustomer = this.authState.isCustomer() || (!this.authState.isAdminRole() && !this.authState.isSuperAdmin());
    const isBranchManager = this.authState.isBranchManager();
    const currentUserId = this.authState.currentCustomerId() || this.getCurrentUserId();
    const userBranchId = this.authState.userBranchId();

    const paymentSource$ = isCustomer
      ? this.getCustomerPayments(currentUserId).pipe(
          map(({ payments }) => payments.find(p => p.id === id) || null)
        )
      : (isBranchManager && userBranchId)
      ? this.getBranchPayments(userBranchId).pipe(
          map(({ payments }) => payments.find(p => p.id === id) || null)
        )
      : this.getAllPayments().pipe(
          map(payments => payments.find(p => p.id === id) || null)
        );

    return paymentSource$.pipe(
      switchMap(payment => {
        if (!payment) return of(null);

        const confirmedUser$ = payment.confirmedByUserId
          ? this.customerService.getById(payment.confirmedByUserId).pipe(catchError(() => of(null)))
          : of(null);

        return forkJoin({
          order: this.orderService.getById(payment.orderId).pipe(catchError(() => of(null))),
          confirmedUser: confirmedUser$,
          branches: this.companyService.getAllBranches().pipe(catchError(() => of([] as CompanyBranch[]))),
          companies: this.companyService.getAllCompanies().pipe(catchError(() => of([] as Company[])))
        }).pipe(
          switchMap(({ order, confirmedUser, branches, companies }) => {
            const customerMap = new Map<number, Customer>();
            if (confirmedUser) {
              customerMap.set(confirmedUser.id, confirmedUser);
            }

            const branchMap = new Map<number, CompanyBranch>();
            branches.forEach(b => branchMap.set(b.id, b));

            const companyMap = new Map<number, Company>();
            companies.forEach(c => companyMap.set(c.id, c));

            const needCustomerFetch = order?.customerId && !customerMap.has(order.customerId);
            const customerSingle$ = needCustomerFetch
              ? this.customerService.getById(order!.customerId).pipe(catchError(() => of(null)))
              : of(order?.customerId ? customerMap.get(order.customerId) || null : null);

            return customerSingle$.pipe(
              map(singleCustomer => {
                if (singleCustomer) {
                  customerMap.set(singleCustomer.id, singleCustomer);
                }

                const customer = order
                  ? (customerMap.get(order.customerId) || (this.authState.currentUser() ? {
                      id: order.customerId,
                      name: this.authState.userName(),
                      email: this.authState.userEmail(),
                      phoneNumber: '',
                      address: '',
                      location: ''
                    } as Customer : undefined))
                  : undefined;
                const branch = order ? branchMap.get(order.companyBranchId) : undefined;
                const company = branch?.companyId ? companyMap.get(branch.companyId) : undefined;
                const resolvedConfirmer = payment.confirmedByUserId
                  ? (customerMap.get(payment.confirmedByUserId) || confirmedUser || undefined)
                  : undefined;

                const details: PaymentDetails = {
                  ...payment,
                  order: order ? {
                    id: order.id,
                    status: order.status,
                    totalPrice: order.totalPrice,
                    deliveryFee: order.deliveryFee,
                    distanceKm: order.distanceKm,
                    grandTotal: order.grandTotal,
                    createdAt: order.createdAt,
                    orderItems: (order.orderItems || []).map(oi => ({
                      id: oi.id,
                      productId: oi.productId,
                      productName: oi.productName,
                      quantity: oi.quantity,
                      unitPrice: oi.unitPrice
                    })),
                    deliveryAddress: order.deliveryAddress,
                    deliveryLatitude: order.deliveryLatitude,
                    deliveryLongitude: order.deliveryLongitude
                  } : undefined,
                  customer: customer ? {
                    id: customer.id,
                    name: customer.name,
                    phoneNumber: customer.phoneNumber,
                    email: customer.email,
                    address: customer.address
                  } : undefined,
                  branch: branch ? {
                    id: branch.id,
                    name: branch.name,
                    address: branch.address,
                    phoneNumber: branch.phoneNumber,
                    companyId: branch.companyId,
                    companyName: company?.name
                  } : undefined,
                  confirmedByName: resolvedConfirmer?.name
                };

                return details;
              })
            );
          })
        );
      }),
      catchError(() => of(null))
    );
  }

  // 11. Statistika (KPI kartochkalari uchun)
  getSummary(branchId?: number, companyId?: number): Observable<PaymentSummary> {
    const isCustomer = this.authState.isCustomer() || (!this.authState.isAdminRole() && !this.authState.isSuperAdmin());
    const isBranchManager = this.authState.isBranchManager();
    const currentUserId = this.authState.currentCustomerId() || this.getCurrentUserId();
    const userBranchId = this.authState.userBranchId();

    const payments$ = isCustomer
      ? this.getCustomerPayments(currentUserId).pipe(map(({ payments }) => payments))
      : (isBranchManager && userBranchId)
      ? this.getBranchPayments(userBranchId).pipe(map(({ payments }) => payments))
      : this.getAllPayments();

    const orders$ = isCustomer
      ? this.orderService.getByCustomerId(currentUserId).pipe(catchError(() => of([] as Order[])))
      : (isBranchManager && userBranchId)
      ? this.orderService.getOrdersByBranchId(userBranchId).pipe(catchError(() => of([] as Order[])))
      : this.orderService.getAll().pipe(catchError(() => of([] as Order[])));

    return forkJoin({
      payments: payments$,
      orders: orders$,
      branches: this.companyService.getAllBranches().pipe(catchError(() => of([] as CompanyBranch[])))
    }).pipe(
      map(({ payments, orders, branches }) => {
        const orderMap = new Map<number, Order>();
        orders.forEach(o => orderMap.set(o.id, o));

        const branchMap = new Map<number, CompanyBranch>();
        branches.forEach(b => branchMap.set(b.id, b));

        // Role scoping
        const userCompanyId = this.authState.userCompanyId();
        const userBranchId = this.authState.userBranchId();

        let scoped = payments;

        if (this.authState.isBranchManager()) {
          const targetBranch = branchId || userBranchId;
          if (targetBranch) {
            scoped = scoped.filter(p => {
              const ord = orderMap.get(p.orderId);
              return ord && ord.companyBranchId === targetBranch;
            });
          }
        } else if (this.authState.isCompanyAdmin()) {
          const targetCompany = companyId || userCompanyId;
          if (targetCompany) {
            scoped = scoped.filter(p => {
              const ord = orderMap.get(p.orderId);
              const br = ord ? branchMap.get(ord.companyBranchId) : undefined;
              return br && br.companyId === targetCompany;
            });
          }
        } else {
          // SuperAdmin with optional filters
          if (branchId) {
            scoped = scoped.filter(p => {
              const ord = orderMap.get(p.orderId);
              return ord && ord.companyBranchId === branchId;
            });
          } else if (companyId) {
            scoped = scoped.filter(p => {
              const ord = orderMap.get(p.orderId);
              const br = ord ? branchMap.get(ord.companyBranchId) : undefined;
              return br && br.companyId === companyId;
            });
          }
        }

        const pendingPayments = scoped.filter(p => p.status === PaymentStatus.Pending);
        const pendingCheckCount = pendingPayments.filter(p => (p.paymentMethod || '').toLowerCase() !== 'cash').length;
        const cashPendingCount = pendingPayments.filter(p => (p.paymentMethod || '').toLowerCase() === 'cash').length;

        const summary: PaymentSummary = {
          totalCount: scoped.length,
          totalAmount: scoped.reduce((sum, p) => sum + (p.amount || 0), 0),
          pendingCount: pendingPayments.length,
          pendingCheckCount,
          cashPendingCount,
          pendingAmount: pendingPayments.reduce((sum, p) => sum + (p.amount || 0), 0),
          completedCount: scoped.filter(p => p.status === PaymentStatus.Completed).length,
          completedAmount: scoped.filter(p => p.status === PaymentStatus.Completed).reduce((sum, p) => sum + (p.amount || 0), 0),
          failedCount: scoped.filter(p => p.status === PaymentStatus.Failed).length,
          failedAmount: scoped.filter(p => p.status === PaymentStatus.Failed).reduce((sum, p) => sum + (p.amount || 0), 0),
          cancelledCount: scoped.filter(p => p.status === PaymentStatus.Cancelled).length,
          cancelledAmount: scoped.filter(p => p.status === PaymentStatus.Cancelled).reduce((sum, p) => sum + (p.amount || 0), 0)
        };

        return summary;
      })
    );
  }

  // Serverdagi rasm URL-ini to'liq formatga keltirish
  getFullImageUrl(path?: string): string {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const base = environment.apiUrl.replace(/\/api\/?$/, '');
    return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  private getCurrentUserId(): number {
    return this.authState.currentUser()?.userId || this.authState.currentCustomerId() || 1;
  }

  // ==================== CURIER CASH METHODS ====================

  // Kuryer: Naqd pul yig'ish va buyurtmani yetkazildi deb belgilash
  collectCash(orderId: number): Observable<boolean> {
    return this.http.put<ResponseModel<boolean>>(`${this.apiUrl}/orders/${orderId}/collect-cash`, null).pipe(
      map(res => unwrapOrThrow(res, 'Naqd pul yig\'ishda xatolik') === true)
    );
  }

  // Kuryer: O'z qarzini ko'rish
  getMyCashSummary(branchId?: number): Observable<CurierCashSummaryDto> {
    let url = `${this.apiUrl}/cash/my-summary`;
    if (branchId) url += `?branchId=${branchId}`;
    return this.http.get<ResponseModel<CurierCashSummaryDto>>(url).pipe(
      map(res => unwrapOrThrow(res, 'Kassa hisobotini yuklashda xatolik'))
    );
  }

  // Admin: Kuryer qarzini ko'rish
  getCurierCashSummary(curierProfileId: number, branchId?: number): Observable<CurierCashSummaryDto> {
    let url = `${this.apiUrl}/cash/${curierProfileId}/summary`;
    if (branchId) url += `?branchId=${branchId}`;
    return this.http.get<ResponseModel<CurierCashSummaryDto>>(url).pipe(
      map(res => unwrapOrThrow(res, 'Kuryer qarzini yuklashda xatolik'))
    );
  }

  // Admin: Kuryerdan pul qabul qilish
  handOverCash(dto: HandOverCashDto): Observable<boolean> {
    return this.http.post<ResponseModel<boolean>>(`${this.apiUrl}/cash/handover`, dto).pipe(
      map(res => unwrapOrThrow(res, 'Pul qabul qilishda xatolik') === true)
    );
  }
}
