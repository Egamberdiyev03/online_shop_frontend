import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, of, map } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Order, CreateOrderDto, OrderStatus, OrderFilter, OrderStatusCounts, parseOrderStatus } from '../models/order.model';
import { PagedResult, PagedQuery } from '../models/payment.model';
import { ResponseModel, unwrapResult, unwrapOrThrow, isErrorResponse } from '../models/response.model';
import { AssignCurierDto } from '../models/curier.model';
import { appendPagedParams, emptyPagedResult, fetchAllPages, MAX_SERVER_PAGE_SIZE } from '../utils/pagination.utils';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/Order`;

  createOrder(dto?: CreateOrderDto): Observable<boolean> {
    return this.http.post<ResponseModel<boolean> | boolean>(`${this.apiUrl}/Create`, dto || {}).pipe(
      map(res => {
        if (res && typeof res === 'object') {
          const resp = res as any;
          if (isErrorResponse(resp)) {
            throw new Error(resp.message || "Buyurtma berishda xatolik yuz berdi.");
          }
        }
        const unwrapped = unwrapResult(res);
        return unwrapped === true || unwrapped === null;
      })
    );
  }

  private normalizeOrder(o: any): Order {
    if (!o) return o;
    const totalPrice = o.totalPrice || 0;
    const deliveryFee = o.deliveryFee ?? 0;
    const distanceKm = o.distanceKm ?? 0;
    const grandTotal = o.grandTotal ?? (totalPrice + deliveryFee);
    return {
      ...o,
      status: parseOrderStatus(o.status),
      customerId: o.customerId || o.userId || 0,
      userId: o.userId || o.customerId || 0,
      totalPrice,
      deliveryFee,
      distanceKm,
      grandTotal
    };
  }

  private normalizeOrders(orders: any): Order[] {
    const list = Array.isArray(orders) ? orders : [];
    return list.map(o => this.normalizeOrder(o));
  }

  getById(id: number): Observable<Order> {
    return this.http.get<ResponseModel<Order> | Order>(`${this.apiUrl}/GetById?id=${id}`).pipe(
      map(res => this.normalizeOrder(unwrapResult(res)))
    );
  }

  /**
   * @deprecated Eski metod - getAllPaged() dan foydalaning
   */
  getAll(): Observable<Order[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getAllPaged({ pageNumber, pageSize }),
      MAX_SERVER_PAGE_SIZE
    );
  }

  /**
   * Barcha buyurtmalarni pagination bilan olish
   * Backend: GET /api/Order/GetAll?PageNumber=1&PageSize=12&SortBy=&IsDescending=false
   */
  getAllPaged(query: PagedQuery = {}): Observable<PagedResult<Order>> {
    const params = appendPagedParams(new HttpParams(), query);

    return this.http.get<ResponseModel<PagedResult<Order>>>(`${this.apiUrl}/GetAll`, { params }).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          return { ...data, items: this.normalizeOrders(data.items) };
        }
        return emptyPagedResult(query);
      })
    );
  }

  getStatusCountsServer(
    baseFilters: Record<string, string> = {},
    scope: { mode: 'all' | 'branch' | 'my'; branchId?: number } = { mode: 'all' }
  ): Observable<OrderStatusCounts> {
    const cleanBase: Record<string, string> = { ...baseFilters };
    delete cleanBase['status'];

    const countStatus = (statusName: string) => {
      const q: PagedQuery = {
        pageNumber: 1,
        pageSize: 1,
        filters: { ...cleanBase, status: statusName }
      };
      const req$ = scope.mode === 'my'
        ? this.getMyOrdersPaged(1, 1, q)
        : (scope.mode === 'branch' && scope.branchId)
        ? this.getOrdersByBranchIdPaged(scope.branchId, q)
        : this.getAllPaged(q);

      return req$.pipe(
        map(res => res?.totalCount || 0),
        catchError(() => of(0))
      );
    };

    return forkJoin({
      pending: countStatus('Pending'),
      confirmed: countStatus('Confirmed'),
      assigned: countStatus('AssignedToCourier'),
      shipped: countStatus('Shipped'),
      delivered: countStatus('Delivered'),
      cancelled: countStatus('Cancelled'),
      failed: countStatus('DeliveryFailed')
    }).pipe(
      map(c => ({
        all: c.pending + c.confirmed + c.assigned + c.shipped + c.delivered + c.cancelled + c.failed,
        ...c
      }))
    );
  }

  getMyOrders(): Observable<Order[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getMyOrdersPaged(pageNumber, pageSize),
      MAX_SERVER_PAGE_SIZE
    );
  }

  /**
   * Pagination bilan foydalanuvchi buyurtmalarini olish
   * Backend: GET /api/Order/GetOrderByUserId?PageNumber=1&PageSize=10
   */
  getMyOrdersPaged(pageNumber: number = 1, pageSize: number = 10, extraQuery: Omit<PagedQuery, 'pageNumber' | 'pageSize'> = {}): Observable<PagedResult<Order>> {
    const query: PagedQuery = { ...extraQuery, pageNumber, pageSize };
    const params = appendPagedParams(new HttpParams(), query, 10);

    return this.http.get<ResponseModel<PagedResult<Order>>>(`${this.apiUrl}/GetOrderByUserId`, { params }).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          return {
            ...data,
            items: this.normalizeOrders(data.items)
          };
        }
        return emptyPagedResult(query, 10);
      })
    );
  }

  // Eskirgan chaqiruvlar uchun moslik (orqaga moslashuv)
  getByCustomerId(_customerId?: number): Observable<Order[]> {
    return this.getMyOrders();
  }

  updateStatus(orderId: number, status: OrderStatus): Observable<boolean> {
    return this.http.put<ResponseModel<boolean> | boolean>(
      `${this.apiUrl}/UpdateStatus?orderId=${orderId}&status=${status}`,
      null
    ).pipe(
      map(res => unwrapOrThrow(res, 'Statusni yangilashda xatolik') === true)
    );
  }

  cancelOrder(orderId: number): Observable<boolean> {
    return this.http.put<ResponseModel<boolean> | boolean>(
      `${this.apiUrl}/Cancel?orderId=${orderId}`,
      null
    ).pipe(
      map(res => unwrapOrThrow(res, 'Buyurtmani bekor qilishda xatolik') === true)
    );
  }

  /**
   * @deprecated Eski metod - getOrdersByBranchIdPaged() dan foydalaning
   */
  getOrdersByBranchId(branchId: number): Observable<Order[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getOrdersByBranchIdPaged(branchId, { pageNumber, pageSize }),
      MAX_SERVER_PAGE_SIZE
    );
  }

  /**
   * Filial bo'yicha buyurtmalarni pagination bilan olish
   * Backend: GET /api/Order/GetOrdersByBranchId?branchId=1&PageNumber=1&PageSize=12
   */
  getOrdersByBranchIdPaged(branchId: number, query: PagedQuery = {}): Observable<PagedResult<Order>> {
    let params = new HttpParams().set('branchId', branchId.toString());
    params = appendPagedParams(params, query);

    return this.http.get<ResponseModel<PagedResult<Order>>>(`${this.apiUrl}/GetOrdersByBranchId`, { params }).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          return { ...data, items: this.normalizeOrders(data.items) };
        }
        return emptyPagedResult(query);
      })
    );
  }

  /**
   * Sana oralig'ida buyurtmalarni olish
   * Backend: GET /api/Order/GetOrdersByDateRange?from=2024-01-01&to=2024-12-31&PageNumber=1&PageSize=12
   */
  getOrdersByDateRange(from: string, to: string, query: PagedQuery = {}): Observable<PagedResult<Order>> {
    let params = new HttpParams()
      .set('from', from)
      .set('to', to);
    params = appendPagedParams(params, query);

    return this.http.get<ResponseModel<PagedResult<Order>>>(`${this.apiUrl}/GetOrdersByDateRange`, { params }).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          return { ...data, items: this.normalizeOrders(data.items) };
        }
        return emptyPagedResult(query);
      })
    );
  }

  fetchAllByDateRange(from: string, to: string): Observable<Order[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getOrdersByDateRange(from, to, { pageNumber, pageSize }),
      MAX_SERVER_PAGE_SIZE
    );
  }

  getOrdersByStatus(status: OrderStatus): Observable<Order[]> {
    return this.http.get<ResponseModel<Order[]> | Order[]>(`${this.apiUrl}/GetOrdersByStatus?status=${status}`).pipe(
      map(res => this.normalizeOrders(unwrapResult(res)))
    );
  }

  computeStatusCounts(orders: Order[]): OrderStatusCounts {
    const counts: OrderStatusCounts = {
      all: orders.length,
      pending: 0,
      confirmed: 0,
      assigned: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      failed: 0
    };

    orders.forEach(o => {
      switch (parseOrderStatus(o.status)) {
        case OrderStatus.Pending:
          counts.pending++;
          break;
        case OrderStatus.Confirmed:
          counts.confirmed++;
          break;
        case OrderStatus.AssignedToCourier:
          counts.assigned++;
          break;
        case OrderStatus.Shipped:
          counts.shipped++;
          break;
        case OrderStatus.Delivered:
          counts.delivered++;
          break;
        case OrderStatus.Cancelled:
          counts.cancelled++;
          break;
        case OrderStatus.DeliveryFailed:
          counts.failed++;
          break;
      }
    });

    return counts;
  }

  filterOrders(
    orders: Order[],
    filter: OrderFilter,
    orderPayments?: Map<number, any>
  ): PagedResult<Order> {
    let result = [...orders];

    // 1. Status chip filter
    if (filter.status !== null && filter.status !== undefined && (filter.status as any) !== '') {
      const stNum = Number(filter.status);
      result = result.filter(o => parseOrderStatus(o.status) === stNum);
    }

    // 2. Branch filter
    if (filter.branchId !== null && filter.branchId !== undefined) {
      result = result.filter(o => o.companyBranchId === Number(filter.branchId));
    }

    // 2.1 Curier filter
    if (filter.curierProfileId !== null && filter.curierProfileId !== undefined) {
      const cId = Number(filter.curierProfileId);
      result = result.filter(o => Number(o.curierProfileId) === cId);
    }

    // 3. Date From filter
    if (filter.dateFrom) {
      const fromTime = new Date(filter.dateFrom).getTime();
      result = result.filter(o => new Date(o.createdAt).getTime() >= fromTime);
    }

    // 4. Date To filter (kun oxirigacha: 23:59:59.999)
    if (filter.dateTo) {
      const toDate = new Date(filter.dateTo);
      toDate.setHours(23, 59, 59, 999);
      const toTime = toDate.getTime();
      result = result.filter(o => new Date(o.createdAt).getTime() <= toTime);
    }

    // 5. Search filter (order ID yoki mahsulot nomi)
    if (filter.search && filter.search.trim()) {
      const term = filter.search.trim().toLowerCase().replace(/^#/, '');
      result = result.filter(o => {
        const idMatches = o.id.toString().includes(term);
        const itemMatches = (o.orderItems || []).some(item =>
          (item.productName && item.productName.toLowerCase().includes(term)) ||
          item.productId.toString().includes(term)
        );
        return idMatches || itemMatches;
      });
    }

    // 6. Payment status filter
    if (filter.paymentStatus && filter.paymentStatus !== 'all' && orderPayments) {
      result = result.filter(o => {
        const pay = orderPayments.get(o.id);
        const payStatus = pay ? Number(pay.status) : null;
        const isCompleted = payStatus === 1;

        switch (filter.paymentStatus) {
          case 'unpaid':
            return !pay;
          case 'pending':
            return payStatus === 0;
          case 'completed':
            return isCompleted;
          case 'failed':
            return payStatus === 2;
          default:
            return true;
        }
      });
    }

    // 7. Sorting
    const sortBy = filter.sortBy || 'createdAt_desc';
    result.sort((a, b) => {
      switch (sortBy) {
        case 'createdAt_asc':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'totalPrice_desc':
          return (b.totalPrice || 0) - (a.totalPrice || 0);
        case 'totalPrice_asc':
          return (a.totalPrice || 0) - (b.totalPrice || 0);
        case 'createdAt_desc':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    // 8. Pagination
    const totalCount = result.length;
    const pageNumber = Math.max(1, filter.pageNumber || 1);
    const pageSize = Math.max(1, filter.pageSize || 10);
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (pageNumber - 1) * pageSize;
    const paginatedItems = result.slice(startIndex, startIndex + pageSize);

    return {
      items: paginatedItems,
      totalCount,
      pageNumber,
      pageSize,
      totalPages,
      hasPreviousPage: pageNumber > 1,
      hasNextPage: pageNumber < totalPages
    };
  }

  // ==================== CURIER METHODS ====================

  assignCurier(dto: AssignCurierDto): Observable<boolean> {
    return this.http.post<ResponseModel<boolean>>(`${this.apiUrl}/assign-curier`, dto).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Kuryer biriktirishda xatolik');
        }
        return unwrapResult(res) === true;
      })
    );
  }

  unassignCurier(orderId: number): Observable<boolean> {
    return this.http.put<ResponseModel<boolean>>(`${this.apiUrl}/${orderId}/unassign-curier`, null).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Kuryerni olib tashlashda xatolik');
        }
        return unwrapResult(res) === true;
      })
    );
  }

  getMyDeliveries(query: PagedQuery = {}): Observable<PagedResult<Order>> {
    const params = appendPagedParams(new HttpParams(), query);
    return this.http.get<ResponseModel<PagedResult<Order>>>(`${this.apiUrl}/my-deliveries`, { params }).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Yetkazmalarni yuklashda xatolik');
        }
        const data = unwrapResult(res);
        if (data && data.items) {
          return { ...data, items: this.normalizeOrders(data.items) };
        }
        return emptyPagedResult(query);
      })
    );
  }

  updateCurierStatus(orderId: number, status: OrderStatus): Observable<boolean> {
    return this.http.put<ResponseModel<boolean>>(
      `${this.apiUrl}/${orderId}/curier-status`,
      null,
      { params: new HttpParams().set('status', status.toString()) }
    ).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Buyurtma holatini yangilashda xatolik');
        }
        return unwrapResult(res) === true;
      })
    );
  }

  rejectAssignment(orderId: number): Observable<boolean> {
    return this.http.put<ResponseModel<boolean>>(`${this.apiUrl}/${orderId}/reject-assignment`, null).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Buyurtmani rad etishda xatolik');
        }
        return unwrapResult(res) === true;
      })
    );
  }

  // ==================== DELIVERY FEE ====================

  /**
   * Yetkazish haqini hisoblash
   * GET /api/Order/delivery-fee?lat={lat}&lon={lon}
   */
  getDeliveryFee(lat: number, lon: number): Observable<DeliveryFeeResult> {
    const params = new HttpParams()
      .set('lat', lat.toString())
      .set('lon', lon.toString());

    return this.http.get<ResponseModel<DeliveryFeeResult>>(`${this.apiUrl}/delivery-fee`, { params }).pipe(
      map(res => {
        if (isErrorResponse(res)) {
          throw new Error((res as any)?.message || 'Yetkazish haqini hisoblashda xatolik');
        }
        const data = unwrapResult(res);
        return {
          isAvailable: data?.isAvailable ?? false,
          error: data?.error ?? null,
          itemsTotal: data?.itemsTotal ?? 0,
          deliveryFee: data?.deliveryFee ?? 0,
          distanceKm: data?.distanceKm ?? 0,
          grandTotal: data?.grandTotal ?? 0
        };
      })
    );
  }
}

// Delivery fee response interface
export interface DeliveryFeeResult {
  isAvailable: boolean;
  error: string | null;
  itemsTotal: number;
  deliveryFee: number;
  distanceKm: number;
  grandTotal: number;
}

