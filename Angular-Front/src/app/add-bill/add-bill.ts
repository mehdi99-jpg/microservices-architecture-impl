import { CurrencyPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, min, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { GATEWAY_BASE_URL, HalResponse } from '../model/api.model';
import { Bill, CreateBillRequest } from '../model/bill.model';
import { Customer } from '../model/customer.model';
import { Product } from '../model/product.model';
import { LoadingService } from '../services/loading.service';

interface AddBillModel {
  customerId: string;
  productId: string;
  quantity: number;
}

@Component({
  selector: 'app-add-bill',
  imports: [CurrencyPipe, FormField, RouterLink],
  templateUrl: './add-bill.html',
  styleUrl: './add-bill.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddBill {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  public readonly loadService = inject(LoadingService);

  public readonly customers = toSignal(
    this.http
      .get<HalResponse<'customers', Customer>>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`)
      .pipe(
        map((response) => response._embedded?.customers ?? []),
        catchError(() => of<Customer[]>([])),
      ),
    { initialValue: [] },
  );

  public readonly products = toSignal(
    this.http
      .get<HalResponse<'products', Product>>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`)
      .pipe(
        map((response) => response._embedded?.products ?? []),
        catchError(() => of<Product[]>([])),
      ),
    { initialValue: [] },
  );

  public readonly bill = signal<AddBillModel>({
    customerId: '',
    productId: '',
    quantity: 1,
  });
  public readonly errorMessage = signal<string | null>(null);

  public readonly billForm = form(this.bill, (path) => {
    required(path.customerId, { message: 'Please select a customer' });
    required(path.productId, { message: 'Please select a product' });
    min(path.quantity, 1, { message: 'Quantity must be at least 1 unit' });
  });

  public readonly selectedProduct = computed(() => {
    const id = Number(this.bill().productId);
    if (!id) {
      return undefined;
    }
    return this.products().find((product) => product.id === id);
  });

  public readonly estimatedTotal = computed(() => {
    const product = this.selectedProduct();
    const qty = Number(this.bill().quantity) || 0;
    if (!product || qty <= 0) {
      return 0;
    }
    return product.price * qty;
  });

  public onSubmit(event: Event): void {
    event.preventDefault();
    if (!this.billForm().valid()) {
      return;
    }

    this.errorMessage.set(null);
    const raw = this.billForm().value();
    const payload: CreateBillRequest = {
      customerId: Number(raw.customerId),
      productId: Number(raw.productId),
      quantity: Number(raw.quantity),
    };

    this.http
      .post<Bill>(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`, payload)
      .subscribe({
        next: () => {
          void this.router.navigateByUrl('/bills');
        },
        error: (err: { message?: string }) => {
          this.errorMessage.set(
            err?.message || 'Failed to create bill in billing-service. Verify all services are up.',
          );
        },
      });
  }
}
