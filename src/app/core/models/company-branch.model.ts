export interface CompanyBranch {
  id: number;
  name: string;
  phoneNumber: string;
  address: string;
  companyId: number;
  latitude: number | null;
  longitude: number | null;
}

export interface CreateCompanyBranchDto {
  name: string;
  phoneNumber: string;
  address: string;
  companyId: number;
  latitude: number | null;
  longitude: number | null;
}

export interface UpdateCompanyBranchDto {
  id: number;
  name: string;
  phoneNumber: string;
  address: string;
  companyId: number;
  latitude: number | null;
  longitude: number | null;
}
