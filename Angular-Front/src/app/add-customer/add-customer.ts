import { HttpClient, HttpContext } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { GATEWAY_BASE_URL, SKIP_GLOBAL_LOADER } from '../model/api.model';
import { Customer } from '../model/customer.model';
import { ToastService } from '../services/toast.service';
import { formatHttpError } from '../shared/http-error.util';
import { isValidTrimmedEmail } from '../shared/number-input.util';
import { HasUnsavedChanges } from '../shared/unsaved-changes.guard';

interface AddCustomerModel {
  name: string;
  email: string;
}

@Component({
  selector: 'app-add-customer',
  imports: [FormField, RouterLink],
  templateUrl: './add-customer.html',
  styleUrl: './add-customer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class AddCustomer implements HasUnsavedChanges {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  public readonly customer = signal<AddCustomerModel>({ name: '', email: '' });
  public readonly submitted = signal<boolean>(false);
  public readonly saved = signal<boolean>(false);
  public readonly isSubmitting = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  public readonly customerForm = form(this.customer, (path) => {
    validate(path.name, ({ value }) => {
      const trimmed = value().trim();
      if (!trimmed) {
        return { kind: 'required', message: 'Enter a full name.' };
      }
      if (trimmed.length < 2) {
        return { kind: 'minLength', message: 'Full name must be at least 2 characters.' };
      }
      if (trimmed.length > 120) {
        return { kind: 'maxLength', message: 'Full name must be 120 characters or fewer.' };
      }
      return undefined;
    });

    validate(path.email, ({ value }) => {
      const trimmed = value().trim();
      if (!trimmed) {
        return { kind: 'required', message: 'Enter an email address.' };
      }
      if (trimmed.length > 254) {
        return { kind: 'maxLength', message: 'Email address must be 254 characters or fewer.' };
      }
      if (!isValidTrimmedEmail(trimmed)) {
        return {
          kind: 'email',
          message: 'Enter a valid email address (for example, name@example.com).',
        };
      }
      return undefined;
    });
  });

  public onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  public trimEmailOnBlur(): void {
    const trimmed = this.customer().email.trim();
    if (trimmed !== this.customer().email) {
      this.customer.update((current) => ({ ...current, email: trimmed }));
    }
  }

  public hasUnsavedChanges(): boolean {
    if (this.saved()) {
      return false;
    }
    const current = this.customer();
    return current.name.trim().length > 0 || current.email.trim().length > 0;
  }

  public showFieldError(field: () => { touched: () => boolean; invalid: () => boolean }): boolean {
    return (this.submitted() || field().touched()) && field().invalid();
  }

  public onSubmit(event: Event): void {
    event.preventDefault();
    if (this.isSubmitting()) {
      return;
    }
    this.submitted.set(true);

    if (!this.customerForm().valid()) {
      this.focusFirstInvalid();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const raw = this.customerForm().value();
    const payload: Customer = {
      name: raw.name.trim(),
      email: raw.email.trim(),
    };

    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .post<Customer>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`, payload, { context })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.saved.set(true);
          this.toast.success(`Customer "${created?.name || payload.name}" added.`);
          void this.router.navigateByUrl('/customers');
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            formatHttpError(err, "We couldn't save this customer right now. Please try again."),
          );
        },
      });
  }

  private focusFirstInvalid(): void {
    const el = this.hostRef.nativeElement;
    if (this.customerForm.name().invalid()) {
      el.querySelector<HTMLElement>('#customerName')?.focus();
    } else if (this.customerForm.email().invalid()) {
      el.querySelector<HTMLElement>('#customerEmail')?.focus();
    }
  }
}
