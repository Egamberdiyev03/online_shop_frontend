// Curier Models

export enum TransportType {
  Foot = 0,
  Car = 1,
  Motorcycle = 2,
  Bicycle = 3
}

export const TransportTypeLabels: Record<any, string> = {
  0: 'Piyoda',
  1: 'Avtomobil',
  2: 'Mototsikl',
  3: 'Velosiped',
  'Foot': 'Piyoda',
  'Car': 'Avtomobil',
  'Motorcycle': 'Mototsikl',
  'Bicycle': 'Velosiped'
};

export const TransportTypeIcons: Record<any, string> = {
  0: '🚶',
  1: '🚗',
  2: '🏍️',
  3: '🚴',
  'Foot': '🚶',
  'Car': '🚗',
  'Motorcycle': '🏍️',
  'Bicycle': '🚴'
};

export interface CreateCurierDto {
  vehicleType: TransportType;
  license?: string;
  profilePictureUrl: string;
  companyId: number;
  companyBranchId: number;
}

export type CurierStatus = 'Pending' | 'Approved' | 'Rejected';

export interface CurierResponseDto {
  id: number;
  userId: number;
  name: string;
  email: string;
  phoneNumber: string;
  vehicleType: TransportType;
  license?: string;
  profilePictureUrl?: string;
  latitude?: number;
  longitude?: number;
  isActive: boolean;
  isOnline: boolean;
  companyId?: number;
  companyBranchId?: number;
  companyName?: string;
  branchName?: string;
  createdAt?: string;
  status?: CurierStatus | string | number;
}

export function parseCurierStatus(curier?: Partial<CurierResponseDto> | null): CurierStatus {
  if (!curier) return 'Pending';
  const raw = curier.status;
  if (raw !== undefined && raw !== null) {
    if (typeof raw === 'number') {
      if (raw === 1) return 'Approved';
      if (raw === 2) return 'Rejected';
      return 'Pending';
    }
    const normalized = String(raw).trim().toLowerCase();
    if (normalized === 'approved' || normalized === '1') return 'Approved';
    if (normalized === 'rejected' || normalized === '2') return 'Rejected';
    if (normalized === 'pending' || normalized === '0') return 'Pending';
  }
  return curier.isActive ? 'Approved' : 'Pending';
}

export interface CurierShortDto {
  id: number;
  name: string;
  phoneNumber: string;
  vehicleType: TransportType;
  profilePictureUrl?: string;
}

export interface UpdateCurierLocationDto {
  latitude: number;
  longitude: number;
}

export interface AssignCurierDto {
  orderId: number;
  curierProfileId: number;
}

export interface CurierCashSummaryDto {
  collected: number;
  handedOver: number;
  debt: number;
}

export interface HandOverCashDto {
  curierProfileId: number;
  companyBranchId: number;
  amount: number;
  note?: string;
}
