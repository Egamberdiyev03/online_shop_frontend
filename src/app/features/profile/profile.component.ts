import { Component, inject, effect, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CustomerService } from '../../core/services/customer.service';
import { CurierService } from '../../core/services/curier.service';
import { PaymentService } from '../../core/services/payment.service';
import { AuthStateService } from '../../core/services/auth-state.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { TelegramService } from '../../core/services/telegram.service';
import { ThemeService } from '../../core/services/theme.service';
import { Customer } from '../../core/models/customer.model';
import { CurierResponseDto, parseCurierStatus } from '../../core/models/curier.model';
import { ImageUrlPipe } from '../../shared/pipes/image-url.pipe';
import { LineIconComponent } from '../../shared/icons/line-icon.component';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { ProfileRowComponent } from './components/profile-row.component';
import { ProfileHelpDialogComponent } from './components/profile-help-dialog.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ImageUrlPipe,
    LineIconComponent,
    SkeletonComponent,
    ErrorStateComponent,
    ProfileRowComponent,
    ProfileHelpDialogComponent
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit, OnDestroy {
  private customerService = inject(CustomerService);
  private curierService = inject(CurierService);
  private paymentService = inject(PaymentService);
  public authState = inject(AuthStateService);
  private authService = inject(AuthService);
  private notification = inject(NotificationService);
  private tg = inject(TelegramService);
  public themeService = inject(ThemeService);
  private router = inject(Router);

  currentCustomer: Customer | null = null;
  curierProfile: CurierResponseDto | null = null;
  customerApplication: CurierResponseDto | null = null;
  curierDebt: number | null = null;
  isLoading = true;
  hasError = false;
  tgPhotoUrl = '';
  avatarBroken = false;
  showHelpModal = false;
  supportCopied = false;
  supportUsername = environment.telegramSupportUsername;

  // Theme support - Telegram Mini App'da mavjud
  hasThemeSupport = true;
  currentTheme: 'auto' | 'light' | 'dark' = 'auto';

  private backButtonCallback?: () => void;
  private lastLoadedRole: string | null = null;

  constructor() {
    effect(() => {
      const role = this.authState.userRole();
      if (role && this.lastLoadedRole && role !== this.lastLoadedRole) {
        this.loadProfile();
      }
      this.lastLoadedRole = role;
    });
  }

  ngOnInit(): void {
    this.loadProfile();
    this.loadTelegramUserPhoto();
    this.checkThemeSupport();
  }

  ngOnDestroy(): void {
    if (this.backButtonCallback) {
      this.tg.hideBackButton();
    }
  }

  private loadTelegramUserPhoto(): void {
    const tgUser = this.tg.telegramUser;
    if (tgUser?.photoUrl) {
      this.tgPhotoUrl = tgUser.photoUrl;
    }
  }

  private checkThemeSupport(): void {
    this.hasThemeSupport = true;
  }

  loadProfile(): void {
    this.isLoading = true;
    this.hasError = false;
    this.avatarBroken = false;
    const userId = this.authState.currentCustomerId();

    if (!userId) {
      this.isLoading = false;
      this.hasError = true;
      return;
    }

    if (this.authState.isCurier()) {
      forkJoin({
        customer: this.customerService.getById(userId).pipe(catchError(() => of(null))),
        curier: this.curierService.getMyProfile().pipe(catchError(() => of(null))),
        cashSummary: this.paymentService.getMyCashSummary().pipe(catchError(() => of(null)))
      }).subscribe({
        next: ({ customer, curier, cashSummary }) => {
          this.currentCustomer = customer;
          this.curierProfile = curier;
          this.curierDebt = cashSummary ? (cashSummary.debt ?? 0) : null;
          this.isLoading = false;
          this.hasError = !customer && !curier;
        },
        error: () => {
          this.isLoading = false;
          this.hasError = true;
        }
      });
      return;
    }

    this.curierProfile = null;
    this.curierDebt = null;
    this.customerApplication = null;

    if (this.authState.isCustomer()) {
      forkJoin({
        customer: this.customerService.getById(userId),
        application: this.curierService.getMyProfile(true).pipe(catchError(() => of(null)))
      }).subscribe({
        next: ({ customer, application }) => {
          this.currentCustomer = customer;
          this.customerApplication = application;
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
          this.hasError = true;
        }
      });
      return;
    }

    this.customerService.getById(userId).subscribe({
      next: (customer) => {
        this.currentCustomer = customer;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.hasError = true;
      }
    });
  }

  get customerApplicationStatus(): 'Pending' | 'Approved' | 'Rejected' | null {
    if (!this.customerApplication) return null;
    return parseCurierStatus(this.customerApplication);
  }

  get avatarUrl(): string {
    const curierPhoto = this.curierProfile?.profilePictureUrl?.trim();
    if (this.authState.isCurier()) {
      return curierPhoto || '';
    }
    return curierPhoto || this.tgPhotoUrl || '';
  }

  get curierStatusLabel(): string {
    if (!this.curierProfile) return 'Offline';
    if (!this.curierProfile.isActive) return 'Tasdiqlanmagan';
    return this.curierProfile.isOnline ? 'Online' : 'Offline';
  }

  formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount || 0) + " so'm";
  }

  get displayName(): string {
    // Telegram user nomi
    const tgUser = this.tg.telegramUser;
    if (tgUser?.firstName) {
      return [tgUser.firstName, tgUser.lastName].filter(Boolean).join(' ');
    }
    // Backend dan
    return this.curierProfile?.name || this.currentCustomer?.name || this.authState.userName() || 'Foydalanuvchi';
  }

  get initials(): string {
    const name = this.displayName.trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (name.slice(0, 2) || 'F').toUpperCase();
  }

  get phoneNumber(): string {
    return this.curierProfile?.phoneNumber || this.currentCustomer?.phoneNumber || '';
  }

  get currentThemeLabel(): string {
    return this.themeService.isDarkMode() ? 'Tungi' : 'Kunduzgi';
  }

  get roleLabel(): string {
    const role = this.authState.userRole();
    switch (role) {
      case 'SuperAdmin': return 'Super Admin';
      case 'CompanyAdmin': return 'Kompaniya Admin';
      case 'BranchManager': return 'Filial Mudiri';
      case 'BranchAdmin': return 'Filial Admin';
      case 'Curier': return 'Kuryer';
      default: return 'Mijoz';
    }
  }

  get roleBadgeClass(): string {
    const role = this.authState.userRole();
    switch (role) {
      case 'SuperAdmin': return 'role-super-admin';
      case 'CompanyAdmin': return 'role-company-admin';
      case 'BranchManager': return 'role-branch-manager';
      case 'BranchAdmin': return 'role-branch-admin';
      case 'Curier': return 'role-curier';
      default: return 'role-customer';
    }
  }

  onMenuClick(): void {
    this.tg.hapticImpact('light');
  }

  openSettings(): void {
    this.tg.hapticImpact('light');
    this.router.navigate(['/profile/settings']);
  }

  openComments(): void {
    this.tg.hapticImpact('light');
    this.router.navigate(['/profile/comments']);
  }

  openNotifications(): void {
    this.tg.hapticImpact('light');
    this.router.navigate(['/notifications']);
  }

  toggleTheme(): void {
    this.tg.hapticImpact('light');
    this.themeService.toggleTheme();
  }

  openHelp(): void {
    this.tg.hapticImpact('light');
    this.supportCopied = false;
    this.showHelpModal = true;
  }

  closeHelp(): void {
    this.showHelpModal = false;
  }

  copySupportHandle(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`@${this.supportUsername}`).then(() => {
        this.supportCopied = true;
      }).catch(() => {});
    }
  }

  openTelegramSupport(): void {
    const telegramUrl = `https://t.me/${this.supportUsername}`;

    if (this.tg.isMiniApp()) {
      this.tg.openTelegramLink(telegramUrl);
    } else {
      window.open(telegramUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async logout(): Promise<void> {
    this.tg.hapticImpact('medium');

    const confirmed = await this.tg.showConfirm('Haqiqatan ham tizimdan chiqmoqchimisiz?');

    if (confirmed) {
      this.tg.hapticNotification('success');
      this.authService.logout();
    }
  }
}
