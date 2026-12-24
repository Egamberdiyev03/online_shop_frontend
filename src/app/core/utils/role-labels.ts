const ROLE_LABELS: Record<string, string> = {
  Customer: 'Mijoz',
  Curier: 'Kuryer',
  BranchManager: 'Filial Mudiri',
  BranchAdmin: 'Filial Admin',
  CompanyAdmin: 'Kompaniya Admini',
  SuperAdmin: 'Super Admin'
};

/** Serverdagi rol nomining ekranda ko'rinadigan matni */
export function roleLabel(role: string | null | undefined): string {
  return role ? ROLE_LABELS[role] ?? role : '';
}
