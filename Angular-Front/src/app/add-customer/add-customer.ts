import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { email, form, FormField, minLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { Customer } from '../model/customer.model';
import { LoadingService } from '../services/loading.service';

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
})
export class AddCustomer {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  public readonly loadService = inject(LoadingService);

  public readonly customer = signal<AddCustomerModel>({ name: '', email: '' });
  public readonly errorMessage = signal<string | null>(null);

  public readonly customerForm = form(this.customer, (path) => {
    required(path.name, { message: 'Full name is required' });
    minLength(path.name, 2, { message: 'Full name must have at least 2 characters' });
    required(path.email, { message: 'Email address is required' });
    email(path.email, { message: 'Please enter a valid email address' });
  });

  public onSubmit(event: Event): void {
    event.preventDefault();
    if (!this.customerForm().valid()) {
      return;
    }

    this.errorMessage.set(null);
    const raw = this.customerForm().value();
    const payload: Customer = {
      name: raw.name.trim(),
      email: raw.email.trim(),
    };

    this.http
      .post<Customer>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`, payload)
      .subscribe({
        next: () => {
          void this.router.navigateByUrl('/customers');
        },
        error: (err: { message?: string }) => {
          this.errorMessage.set(err?.message || 'Failed to save customer in customer-service.');
        },
      });
  }
}
