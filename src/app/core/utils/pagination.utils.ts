import { HttpParams } from '@angular/common/http';
import { Observable, of, EMPTY } from 'rxjs';
import { expand, reduce } from 'rxjs/operators';
import { PagedQuery, PagedResult } from '../models/payment.model';

export const MAX_SERVER_PAGE_SIZE = 50;

export function clampServerPageSize(pageSize?: number, fallback = 10): number {
  const size = pageSize && pageSize > 0 ? Math.floor(pageSize) : fallback;
  return Math.min(Math.max(1, size), MAX_SERVER_PAGE_SIZE);
}

export function appendPagedParams(
  params: HttpParams,
  query: PagedQuery = {},
  defaultPageSize = 12
): HttpParams {
  const pageNumber = query.pageNumber && query.pageNumber > 0 ? query.pageNumber : 1;
  const pageSize = query.pageSize ? clampServerPageSize(query.pageSize, defaultPageSize) : undefined;

  params = params.set('PageNumber', pageNumber.toString());
  if (pageSize) {
    params = params.set('PageSize', pageSize.toString());
  }
  if (query.sortBy) {
    params = params.set('SortBy', query.sortBy);
  }
  if (query.isDescending !== undefined) {
    params = params.set('IsDescending', query.isDescending.toString());
  }
  if (query.filters) {
    Object.entries(query.filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(`Filters[${key}]`, String(value).trim());
      }
    });
  }
  return params;
}

export function emptyPagedResult<T>(query: PagedQuery = {}, defaultPageSize = 12): PagedResult<T> {
  return {
    items: [],
    totalCount: 0,
    pageNumber: query.pageNumber || 1,
    pageSize: query.pageSize || defaultPageSize,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false
  };
}

/**
 * Fetches all pages sequentially using the backend's 50-item page cap
 * ONLY for endpoints/aggregations that lack a dedicated server summary API.
 */
export function fetchAllPages<T>(
  fetchPage: (pageNumber: number, pageSize: number) => Observable<PagedResult<T>>,
  pageSize = MAX_SERVER_PAGE_SIZE,
  maxPages = 100
): Observable<T[]> {
  const safeSize = clampServerPageSize(pageSize, MAX_SERVER_PAGE_SIZE);
  let currentPage = 1;

  return fetchPage(1, safeSize).pipe(
    expand((res) => {
      const items = res?.items || [];
      const totalPages = res?.totalPages || Math.ceil((res?.totalCount || 0) / (res?.pageSize || safeSize));
      const hasMore = (res?.hasNextPage ?? (currentPage < totalPages)) && items.length > 0 && currentPage < maxPages;
      if (!hasMore) {
        return EMPTY;
      }
      currentPage++;
      return fetchPage(currentPage, safeSize);
    }),
    reduce((acc: T[], res) => {
      if (res?.items?.length) {
        acc.push(...res.items);
      }
      return acc;
    }, [] as T[])
  );
}

export function getVisiblePages(currentPage: number, totalPages: number, radius = 2): number[] {
  const pages: number[] = [];
  if (totalPages < 1) return pages;
  const start = Math.max(1, currentPage - radius);
  const end = Math.min(totalPages, currentPage + radius);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  return pages;
}
