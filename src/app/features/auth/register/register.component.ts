import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { RouterModule, Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LineIconComponent } from '../../../shared/icons/line-icon.component';
import { TelegramButtonComponent } from '../components/telegram-button.component';

/** 1-qadam maydonlari; qolganlari 2-qadamda */
const ACCOUNT_FIELDS = ['name', 'email', 'password', 'confirmPassword'];

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  if (!password || !confirmPassword) return null;
  return password.value === confirmPassword.value ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterModule, ReactiveFormsModule, LineIconComponent, TelegramButtonComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private notification = inject(NotificationService);

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);

  step = signal<1 | 2>(1);
  showPassword = false;
  isLoading = false;

  registerForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required]],
    location: ['', [Validators.required]],
    address: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]]
  }, { validators: passwordMatchValidator });

  get f() {
    return this.registerForm.controls;
  }

  isInvalid(name: string): boolean {
    const control = this.f[name];
    return control.touched && control.invalid;
  }

  get confirmError(): string {
    const control = this.f['confirmPassword'];
    if (!control.touched) return '';
    if (control.errors?.['required']) return 'Parolni qayta kiriting.';
    return this.registerForm.errors?.['passwordMismatch'] ? 'Parollar bir-biriga mos kelmadi.' : '';
  }

  goToStep(step: 1 | 2): void {
    this.step.set(step);
    this.focusField(step === 1 ? '#name' : '#phoneNumber');
  }

  private focusField(selector: string): void {
    afterNextRender(() => {
      this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
    }, { injector: this.injector });
  }

  private continueToContacts(): void {
    const fields = ACCOUNT_FIELDS.map(name => this.f[name]);
    fields.forEach(control => control.markAsTouched());

    if (fields.some(control => control.invalid) || this.registerForm.errors?.['passwordMismatch']) {
      this.focusField('.is-invalid');
      return;
    }
    this.goToStep(2);
  }

  onSubmit(): void {
    if (this.isLoading) return;

    if (this.step() === 1) {
      this.continueToContacts();
      return;
    }

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.focusField('.is-invalid');
      return;
    }

    this.isLoading = true;
    const formVal = this.registerForm.value;

    const dto = {
      name: (formVal.name || '').trim(),
      email: (formVal.email || '').trim().toLowerCase(),
      password: formVal.password,
      phoneNumber: (formVal.phoneNumber || '').trim() || '+998901234567',
      location: (formVal.location || '').trim() || 'Toshkent',
      address: (formVal.address || '').trim() || "Ko'rsatilmagan"
    };

    this.authService.register(dto).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.notification.success(res.message || "Ro'yxatdan o'tish muvaffaqiyatli! Emailingizga tasdiqlash kodi yuborildi.");
        this.router.navigate(['/confirm-email'], {
          queryParams: { email: dto.email }
        });
      },
      error: (err) => {
        this.isLoading = false;
        let msg = "Ro'yxatdan o'tishda xatolik yuz berdi.";
        if (err?.error?.errors) {
          const list = Object.values(err.error.errors).flat() as string[];
          msg = list.join('. ');
        } else if (err?.error?.message) {
          msg = err.error.message;
        } else if (err?.message) {
          msg = err.message;
        }
        this.notification.error(msg);
      }
    });
  }
}
