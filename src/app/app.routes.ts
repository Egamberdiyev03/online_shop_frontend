import { AdminDashboardComponent } from './features/admin/admin-dashboard/admin-dashboard.component';
import { Routes } from '@angular/router';
import { customerGuard, superAdminGuard, adminGuard, authGuard, branchDetailGuard, analyticsGuard, curierGuard, curierApplicationsGuard, cashAdminGuard, nonCurierGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'products'
  },
  {
    path: 'products',
    loadComponent: () => import('./features/products/product-list/product-list.component').then(m => m.ProductListComponent),
    canActivate: [nonCurierGuard]
  },
  {
    path: 'products/:id',
    loadComponent: () => import('./features/products/product-detail/product-detail.component').then(m => m.ProductDetailComponent),
    canActivate: [nonCurierGuard],
    data: { showBack: true, title: 'Mahsulot', backFallback: '/products', hideBottomNav: true }
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/cart/cart-view/cart-view.component').then(m => m.CartViewComponent),
    canActivate: [customerGuard]
  },
  {
    path: 'orders',
    loadComponent: () => import('./features/orders/orders-list/orders-list.component').then(m => m.OrdersListComponent),
    canActivate: [nonCurierGuard]
  },
  {
    path: 'categories',
    loadComponent: () => import('./features/categories/category-list/category-list.component').then(m => m.CategoryListComponent),
    canActivate: [superAdminGuard]
  },
  {
    path: 'companies',
    loadComponent: () => import('./features/companies/company-list/company-list.component').then(m => m.CompanyListComponent)
  },
  {
    path: 'companies/:id',
    loadComponent: () => import('./features/companies/company-detail/company-detail.component').then(m => m.CompanyDetailComponent),
    data: { showBack: true, title: 'Kompaniya', backFallback: '/companies' }
  },
  {
    path: 'branches/:id',
    loadComponent: () => import('./features/companies/branch-detail/branch-detail.component').then(m => m.BranchDetailComponent),
    canActivate: [branchDetailGuard],
    data: { showBack: true, title: 'Filial', backFallback: '/map' }
  },
  {
    path: 'map',
    loadComponent: () => import('./features/map/branches-map/branches-map.component').then(m => m.BranchesMapComponent),
    data: { showBack: true, title: 'Filiallar', backFallback: '/profile' }
  },
  {
    path: 'customers',
    loadComponent: () => import('./features/customers/customer-list/customer-list.component').then(m => m.CustomerListComponent),
    canActivate: [superAdminGuard],
    data: { showBack: true, title: 'Mijozlar', backFallback: '/admin' }
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    data: { hideBottomNav: true }
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
    data: { hideBottomNav: true }
  },
  {
    path: 'confirm-email',
    loadComponent: () => import('./features/auth/confirm-email/confirm-email.component').then(m => m.ConfirmEmailComponent),
    data: { hideBottomNav: true }
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
    canActivate: [authGuard]
  },
  {
    path: 'profile/comments',
    loadComponent: () => import('./features/profile/my-comments/my-comments.component').then(m => m.MyCommentsComponent),
    canActivate: [customerGuard],
    data: { showBack: true, title: 'Sharhlarim', backFallback: '/profile' }
  },
  {
    path: 'profile/settings',
    loadComponent: () => import('./features/profile/profile-settings/profile-settings.component').then(m => m.ProfileSettingsComponent),
    canActivate: [authGuard],
    data: { showBack: true, title: 'Sozlamalar', backFallback: '/profile' }
  },
  {
    path: 'profile/become-curier',
    loadComponent: () => import('./features/curier/curier-apply/curier-apply.component').then(m => m.CurierApplyComponent),
    canActivate: [customerGuard],
    data: { showBack: true, title: "Kuryer bo'lish", backFallback: '/profile' }
  },
  {
    path: 'notifications',
    loadComponent: () => import('./features/notifications/notifications-list.component').then(m => m.NotificationsListComponent),
    canActivate: [authGuard],
    data: { showBack: true, title: 'Bildirishnomalar', backFallback: '/profile' }
  },
  {
    path: 'payments',
    loadComponent: () => import('./features/payments/customer-payments-list/customer-payments-list.component').then(m => m.CustomerPaymentsListComponent),
    canActivate: [customerGuard],
    data: { showBack: true, title: "To'lovlarim", backFallback: '/profile' }
  },
  {
    path: 'payments/:id',
    loadComponent: () => import('./features/payments/payment-detail/payment-detail.component').then(m => m.PaymentDetailComponent),
    canActivate: [customerGuard],
    data: { showBack: true, title: "To'lov", backFallback: '/payments' }
  },
  {
    path: 'admin/payments',
    loadComponent: () => import('./features/payments/admin-payments-list/admin-payments-list.component').then(m => m.AdminPaymentsListComponent),
    canActivate: [adminGuard],
    data: { showBack: true, title: "To'lovlar", backFallback: '/admin' }
  },
  {
    path: 'admin/payments/:id',
    loadComponent: () => import('./features/payments/payment-detail/payment-detail.component').then(m => m.PaymentDetailComponent),
    canActivate: [adminGuard],
    data: { showBack: true, title: "To'lov", backFallback: '/admin/payments' }
  },
  {
    path: 'order-items',
    loadComponent: () => import('./features/placeholders/placeholder.component').then(m => m.PlaceholderComponent),
    data: { type: 'order-items', showBack: true, title: 'Buyurtma tarkibi', backFallback: '/orders' },
    canActivate: [nonCurierGuard]
  },
  {
    path: 'admin',
    component: AdminDashboardComponent,
    canActivate: [adminGuard]
  },
  {
    path: 'analytics',
    component: AdminDashboardComponent,
    canActivate: [analyticsGuard],
    data: { showBack: true, title: 'Analitika', backFallback: '/admin' }
  },
  // Kuryer sahifalari
  {
    path: 'curier',
    canActivate: [curierGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'profile', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/curier/curier-dashboard/curier-dashboard.component').then(m => m.CurierDashboardComponent)
      },
      {
        path: 'deliveries',
        loadComponent: () => import('./features/curier/curier-deliveries/curier-deliveries.component').then(m => m.CurierDeliveriesComponent),
        data: { showBack: true, title: 'Yetkazmalarim', backFallback: '/curier/dashboard' }
      },
      {
        path: 'orders/:id',
        loadComponent: () => import('./features/curier/curier-deliveries/curier-deliveries.component').then(m => m.CurierDeliveriesComponent),
        data: { showBack: true, title: 'Buyurtma', backFallback: '/curier/deliveries' }
      }
    ]
  },
  {
    path: 'become-curier',
    redirectTo: 'profile/become-curier',
    pathMatch: 'full'
  },
  // Admin kuryer sahifalari
  {
    path: 'admin/curier-applications',
    loadComponent: () => import('./features/admin/admin-curiers/admin-curiers.component').then(m => m.AdminCuriersComponent),
    canActivate: [curierApplicationsGuard],
    data: { applicationsOnly: true, showBack: true, title: 'Kuryer arizalari', backFallback: '/admin' }
  },
  {
    path: 'admin/curiers',
    loadComponent: () => import('./features/admin/admin-curiers/admin-curiers.component').then(m => m.AdminCuriersComponent),
    canActivate: [adminGuard],
    data: { showBack: true, title: 'Kuryerlar', backFallback: '/admin' }
  },
  {
    path: 'admin/curiers/:id',
    loadComponent: () => import('./features/admin/admin-curiers/admin-curiers.component').then(m => m.AdminCuriersComponent),
    canActivate: [adminGuard],
    data: { showBack: true, title: 'Kuryer profili', backFallback: '/admin/curiers' }
  },
  {
    path: 'admin/comments',
    loadComponent: () => import('./features/admin/branch-comments/branch-comments.component').then(m => m.BranchCommentsComponent),
    canActivate: [adminGuard],
    data: { showBack: true, title: 'Filial sharhlari', backFallback: '/admin' }
  },
  {
    path: 'admin/cash',
    loadComponent: () => import('./features/admin/admin-cash/admin-cash.component').then(m => m.AdminCashComponent),
    canActivate: [cashAdminGuard],
    data: { showBack: true, title: 'Naqd pul hisobi', backFallback: '/admin' }
  },
  {
    path: '**',
    redirectTo: 'products'
  }
];
