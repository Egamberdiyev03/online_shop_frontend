import { Component, OnInit, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { CurierService } from '../../../core/services/curier.service';
import { CompanyService } from '../../../core/services/company.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { UserNotificationService } from '../../../core/services/user-notification.service';
import {
  CreateCurierDto,
  CurierResponseDto,
  TransportType,
  TransportTypeIcons,
  TransportTypeLabels,
  parseCurierStatus
} from '../../../core/models/curier.model';
import { Company } from '../../../core/models/company.model';
import { CompanyBranch } from '../../../core/models/company-branch.model';
import { ImageUrlPipe } from '../../../shared/pipes/image-url.pipe';

@Component({
  selector: 'app-curier-apply',
  standalone: true,
  imports: [CommonModule, FormsModule, ImageUrlPipe],
  templateUrl: './curier-apply.component.html',
  styleUrl: './curier-apply.component.css'
})
export class CurierApplyComponent implements OnInit {
  private curierService = inject(CurierService);
  private companyService = inject(CompanyService);
  public authState = inject(AuthStateService);
  private notification = inject(NotificationService);
  private userNotification = inject(UserNotificationService);
  private router = inject(Router);
  private handledRejectedAt = this.userNotification.lastCurierRejectedAt();

  checkingStatus = signal(true);
  loading = signal(false);
  submitted = signal(false);
  rejected = signal(false);
  alreadyAppliedNotice = signal<string | null>(null);
  existingProfile = signal<CurierResponseDto | null>(null);
  existingPhotoUrl = signal<string | null>(null);

  companiesLoading = signal(false);
  branchesLoading = signal(false);
  companies = signal<Company[]>([]);
  branches = signal<CompanyBranch[]>([]);

  vehicleType: number | '' = '';
  license = '';
  selectedCompanyId: number | '' = '';
  selectedBranchId: number | '' = '';

  selectedPhotoFile: File | null = null;
  photoPreviewUrl = signal<string | null>(null);
  photoError = signal<string | null>(null);
  submitAttempted = signal(false);

  transportTypes = [
    { value: TransportType.Foot, label: TransportTypeLabels[0], icon: TransportTypeIcons[0] },
    { value: TransportType.Car, label: TransportTypeLabels[1], icon: TransportTypeIcons[1] },
    { value: TransportType.Motorcycle, label: TransportTypeLabels[2], icon: TransportTypeIcons[2] },
    { value: TransportType.Bicycle, label: TransportTypeLabels[3], icon: TransportTypeIcons[3] }
  ];

  constructor() {
    effect(() => {
      if (this.authState.isCurier() && this.existingProfile()?.isActive) {
        this.router.navigate(['/curier/dashboard']);
      }
    });

    effect(() => {
      const rejectedAt = this.userNotification.lastCurierRejectedAt();
      if (rejectedAt > this.handledRejectedAt) {
        this.handledRejectedAt = rejectedAt;
        this.submitted.set(false);
        this.rejected.set(true);
        this.alreadyAppliedNotice.set(null);
        this.curierService.getMyProfile(true).pipe(catchError(() => of(null))).subscribe(profile => {
          if (profile) {
            this.existingProfile.set(profile);
          }
        });
      }
    });
  }

  ngOnInit(): void {
    this.checkExistingApplication();
  }

  private checkExistingApplication(): void {
    this.checkingStatus.set(true);
    this.curierService.getMyProfile(true).pipe(
      catchError(() => of(null))
    ).subscribe(profile => {
      this.checkingStatus.set(false);
      if (profile) {
        this.existingProfile.set(profile);
        const status = parseCurierStatus(profile);
        if (profile.isActive && this.authState.isCurier()) {
          this.router.navigate(['/curier/dashboard']);
          return;
        }
        if (status === 'Rejected') {
          this.submitted.set(false);
          this.rejected.set(true);
          this.alreadyAppliedNotice.set(null);
          return;
        }
        this.rejected.set(false);
        this.submitted.set(true);
        if (!profile.isActive) {
          this.alreadyAppliedNotice.set("Siz allaqachon ariza yuborgansiz. Admin tasdiqlashini kuting.");
        }
        return;
      }

      this.rejected.set(false);
      this.submitted.set(false);
      this.loadCompanies();
    });
  }

  startReapply(): void {
    const profile = this.existingProfile();
    this.rejected.set(false);
    this.submitted.set(false);
    this.submitAttempted.set(false);
    this.alreadyAppliedNotice.set(null);
    this.photoError.set(null);
    this.selectedPhotoFile = null;
    this.photoPreviewUrl.set(null);

    if (profile) {
      this.vehicleType = this.parseTransportTypeValue(profile.vehicleType);
      this.license = profile.license || '';
      this.existingPhotoUrl.set(profile.profilePictureUrl || null);

      const companyId = profile.companyId && profile.companyId > 0 ? profile.companyId : '';
      this.selectedCompanyId = companyId;
      this.selectedBranchId = '';
      this.branches.set([]);

      this.loadCompanies();
      if (companyId) {
        this.branchesLoading.set(true);
        this.companyService.getBranchesByCompanyId(companyId).subscribe({
          next: list => {
            this.branches.set(list || []);
            this.selectedBranchId = profile.companyBranchId && profile.companyBranchId > 0 ? profile.companyBranchId : '';
            this.branchesLoading.set(false);
          },
          error: () => {
            this.branchesLoading.set(false);
            this.notification.error("Filiallar ro'yxatini yuklab bo'lmadi");
          }
        });
      }
      return;
    }

    this.loadCompanies();
  }

  private parseTransportTypeValue(type: TransportType | string | number | undefined): number | '' {
    if (type === undefined || type === null || type === '') return '';
    if (typeof type === 'number') return type;
    const normalized = String(type).trim().toLowerCase();
    if (normalized === 'foot' || normalized === '0') return TransportType.Foot;
    if (normalized === 'car' || normalized === '1') return TransportType.Car;
    if (normalized === 'motorcycle' || normalized === '2') return TransportType.Motorcycle;
    if (normalized === 'bicycle' || normalized === '3') return TransportType.Bicycle;
    return '';
  }

  loadCompanies(): void {
    this.companiesLoading.set(true);
    this.companyService.getAllCompanies().subscribe({
      next: list => {
        this.companies.set(list || []);
        this.companiesLoading.set(false);
      },
      error: () => {
        this.companiesLoading.set(false);
        this.notification.error("Kompaniyalar ro'yxatini yuklab bo'lmadi");
      }
    });
  }

  get requiresLicense(): boolean {
    if (this.vehicleType === '') return false;
    const v = Number(this.vehicleType);
    return v === TransportType.Car || v === TransportType.Motorcycle;
  }

  get vehicleTypeError(): string | null {
    if (!this.submitAttempted()) return null;
    if (this.vehicleType === '' || this.vehicleType === null || this.vehicleType === undefined) {
      return 'Transport turini tanlang';
    }
    return null;
  }

  get licenseError(): string | null {
    if (!this.submitAttempted()) return null;
    if (this.requiresLicense && !this.license.trim()) {
      return 'Avtomobil yoki mototsikl uchun guvohnoma raqami majburiy';
    }
    return null;
  }

  get companyError(): string | null {
    if (!this.submitAttempted()) return null;
    if (!this.selectedCompanyId || Number(this.selectedCompanyId) <= 0) {
      return 'Kompaniyani tanlang';
    }
    return null;
  }

  get branchError(): string | null {
    if (!this.submitAttempted()) return null;
    if (!this.selectedBranchId || Number(this.selectedBranchId) <= 0) {
      return 'Filialni tanlang';
    }
    return null;
  }

  onVehicleTypeChange(val: number | string): void {
    this.vehicleType = val === '' || val == null ? '' : Number(val);
    if (!this.requiresLicense) {
      this.license = '';
    }
  }

  onCompanyChange(val: number | string): void {
    const companyId = val === '' || val == null ? '' : Number(val);
    this.selectedCompanyId = companyId;
    this.selectedBranchId = '';
    this.branches.set([]);

    if (!companyId || companyId <= 0) return;

    this.branchesLoading.set(true);
    this.companyService.getBranchesByCompanyId(companyId).subscribe({
      next: list => {
        this.branches.set(list || []);
        this.branchesLoading.set(false);
      },
      error: () => {
        this.branchesLoading.set(false);
        this.notification.error("Filiallar ro'yxatini yuklab bo'lmadi");
      }
    });
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    this.photoError.set(null);
    if (!file) return;

    const allowedExt = ['.jpg', '.jpeg', '.png', '.webp'];
    const lower = file.name.toLowerCase();
    if (!allowedExt.some(ext => lower.endsWith(ext)) || !file.type.startsWith('image/')) {
      const msg = 'Faqat .jpg, .jpeg, .png, .webp rasmlar qabul qilinadi!';
      this.photoError.set(msg);
      this.notification.error(msg);
      input.value = '';
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      const msg = 'Rasm hajmi 3MB dan oshmasligi kerak!';
      this.photoError.set(msg);
      this.notification.error(msg);
      input.value = '';
      return;
    }

    this.selectedPhotoFile = file;
    this.existingPhotoUrl.set(null);
    const reader = new FileReader();
    reader.onload = () => {
      this.photoPreviewUrl.set(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  removePhoto(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.selectedPhotoFile = null;
    this.photoPreviewUrl.set(null);
    this.existingPhotoUrl.set(null);
    this.photoError.set(null);
  }

  submit(): void {
    if (this.loading()) return;
    this.submitAttempted.set(true);

    const hasPhoto = Boolean(this.selectedPhotoFile || this.existingPhotoUrl());
    if (!hasPhoto && !this.photoError()) {
      this.photoError.set('Profil rasmini yuklang');
    }

    if (
      this.vehicleTypeError ||
      this.licenseError ||
      this.companyError ||
      this.branchError ||
      this.photoError() ||
      !hasPhoto
    ) {
      this.notification.warning("Iltimos, barcha majburiy maydonlarni to'ldiring.");
      return;
    }

    this.loading.set(true);

    const photoUrl$ = this.selectedPhotoFile
      ? this.curierService.uploadPhoto(this.selectedPhotoFile)
      : of(this.existingPhotoUrl()!);

    photoUrl$.pipe(
      switchMap((uploadedUrl) => {
        if (!uploadedUrl) {
          throw new Error('Rasm URL manzili olinmadi');
        }
        const dto: CreateCurierDto = {
          vehicleType: Number(this.vehicleType) as TransportType,
          license: this.license.trim() || undefined,
          profilePictureUrl: uploadedUrl,
          companyId: Number(this.selectedCompanyId),
          companyBranchId: Number(this.selectedBranchId)
        };
        return this.curierService.apply(dto);
      })
    ).subscribe({
      next: () => {
        this.rejected.set(false);
        this.submitted.set(true);
        this.alreadyAppliedNotice.set(null);
        this.loading.set(false);
        this.notification.success("Arizangiz qabul qilindi, admin tasdiqlashini kuting");
        this.curierService.getMyProfile(true).pipe(catchError(() => of(null))).subscribe(p => {
          if (p) this.existingProfile.set(p);
        });
      },
      error: (err) => {
        const msg = err?.error?.message || err?.message || 'Xatolik yuz berdi';
        this.loading.set(false);

        if (typeof msg === 'string' && msg.toLowerCase().includes('allaqachon')) {
          this.notification.info("Siz allaqachon ariza yuborgansiz. Admin tasdiqlashini kuting.");
          this.alreadyAppliedNotice.set("Siz allaqachon ariza yuborgansiz. Arizangiz admin tomonidan ko'rib chiqilmoqda.");
          this.rejected.set(false);
          this.submitted.set(true);
          this.curierService.getMyProfile(true).pipe(catchError(() => of(null))).subscribe(p => {
            if (p) this.existingProfile.set(p);
          });
          return;
        }

        this.notification.error(msg);
      }
    });
  }

  getTransportLabel(type: TransportType | string | number): string {
    return TransportTypeLabels[type] || "Noma'lum";
  }

  goHome(): void {
    this.router.navigate([this.authState.isCurier() ? '/curier/dashboard' : '/products']);
  }

  goBackToProfile(): void {
    this.router.navigate(['/profile']);
  }
}
