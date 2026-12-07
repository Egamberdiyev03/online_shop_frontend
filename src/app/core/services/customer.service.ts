import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Customer, CreateCustomerDto, UpdateCustomerDto } from '../models/customer.model';
import { ResponseModel, unwrapResult } from '../models/response.model';
import { PagedResult, PagedQuery } from '../models/payment.model';
import { appendPagedParams, emptyPagedResult, fetchAllPages, MAX_SERVER_PAGE_SIZE } from '../utils/pagination.utils';

@Injectable({
  providedIn: 'root'
})
export class CustomerService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/User`;

  getAll(pageSize = MAX_SERVER_PAGE_SIZE): Observable<Customer[]> {
    return this.getAllPaged({ pageNumber: 1, pageSize }).pipe(
      map(res => res.items || [])
    );
  }

  fetchAllBatched(query: Omit<PagedQuery, 'pageNumber' | 'pageSize'> = {}): Observable<Customer[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getAllPaged({ ...query, pageNumber, pageSize }),
      MAX_SERVER_PAGE_SIZE
    );
  }

  getAllPaged(query: PagedQuery = { pageNumber: 1, pageSize: 20 }): Observable<PagedResult<Customer>> {
    const params = appendPagedParams(new HttpParams(), {
      pageNumber: query.pageNumber || 1,
      pageSize: query.pageSize || 20,
      sortBy: query.sortBy,
      isDescending: query.isDescending,
      filters: query.filters
    }, 20);

    return this.http.get<Customer[] | PagedResult<Customer> | ResponseModel<PagedResult<Customer> | Customer[]>>(
      `${this.apiUrl}/GetAll`,
      { params }
    ).pipe(
      map(res => {
        const data = unwrapResult(res as any);
        if (Array.isArray(data)) {
          return {
            items: data,
            totalCount: data.length,
            pageNumber: query.pageNumber || 1,
            pageSize: data.length || query.pageSize || 20,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false
          };
        }
        if (data && Array.isArray((data as PagedResult<Customer>).items)) {
          const paged = data as PagedResult<Customer>;
          const size = paged.pageSize || query.pageSize || 20;
          const total = paged.totalCount ?? paged.items.length;
          const totalPages = paged.totalPages ?? (size > 0 ? Math.ceil(total / size) : 0);
          const page = paged.pageNumber || query.pageNumber || 1;
          return {
            ...paged,
            pageNumber: page,
            pageSize: size,
            totalCount: total,
            totalPages,
            hasPreviousPage: paged.hasPreviousPage ?? page > 1,
            hasNextPage: paged.hasNextPage ?? page < totalPages
          };
        }
        return emptyPagedResult(query, 20);
      })
    );
  }

  getById(id: number): Observable<Customer> {
    return this.http.get<ResponseModel<Customer> | Customer>(`${this.apiUrl}/GetById?id=${id}`).pipe(
      map(res => unwrapResult(res))
    );
  }

  create(dto: CreateCustomerDto): Observable<Customer> {
    return this.http.post<Customer | ResponseModel<Customer>>(`${this.apiUrl}/Create`, dto).pipe(
      map(res => unwrapResult(res))
    );
  }

  update(dto: UpdateCustomerDto): Observable<Customer> {
    return this.http.put<ResponseModel<Customer> | Customer>(`${this.apiUrl}/Update`, dto).pipe(
      map(res => unwrapResult(res))
    );
  }

  delete(id: number): Observable<boolean> {
    return this.http.delete<ResponseModel<boolean> | boolean>(`${this.apiUrl}/Delete?id=${id}`).pipe(
      map(res => unwrapResult(res) === true)
    );
  }

  assignCompanyAdmin(userId: number, companyId: number): Observable<any> { 
    return this.http.post<any>(this.apiUrl + '/AssignCompanyAdmin?userId=' + userId + '&companyId=' + companyId, null); 
  }

  removeCompanyAdmin(userId: number): Observable<any> { 
    return this.http.post<any>(this.apiUrl + '/RemoveCompanyAdmin?userId=' + userId, null); 
  }

  assignBranchManager(userId: number, branchId: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/AssignBranchManager?userId=${userId}&branchId=${branchId}`, null);
  }

  removeBranchManager(userId: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/RemoveBranchManager?userId=${userId}`, null);
  }

  /**
   * @deprecated Eski metod - getUsersByBranchIdPaged() dan foydalaning
   */
  getUsersByBranchId(branchId: number): Observable<Customer[]> {
    return fetchAllPages(
      (pageNumber, pageSize) => this.getUsersByBranchIdPaged(branchId, { pageNumber, pageSize }),
      MAX_SERVER_PAGE_SIZE
    );
  }

  /**
   * Filial bo'yicha foydalanuvchilarni pagination bilan olish
   * Backend: GET /api/User/GetUsersByBranchId?branchId=1&PageNumber=1&PageSize=10&SortBy=&IsDescending=false
   */
  getUsersByBranchIdPaged(branchId: number, query: PagedQuery = {}): Observable<PagedResult<Customer>> {
    let params = new HttpParams().set('branchId', branchId.toString());
    params = appendPagedParams(params, query);

    return this.http.get<ResponseModel<PagedResult<Customer>>>(`${this.apiUrl}/GetUsersByBranchId`, { params }).pipe(
      map(res => {
        const data = unwrapResult(res);
        if (data && data.items) {
          const size = data.pageSize || query.pageSize || 12;
          const total = data.totalCount ?? data.items.length;
          const totalPages = data.totalPages ?? (size > 0 ? Math.ceil(total / size) : 0);
          const page = data.pageNumber || query.pageNumber || 1;
          return {
            ...data,
            pageNumber: page,
            pageSize: size,
            totalCount: total,
            totalPages,
            hasPreviousPage: data.hasPreviousPage ?? page > 1,
            hasNextPage: data.hasNextPage ?? page < totalPages
          };
        }
        return emptyPagedResult(query);
      })
    );
  }
}
