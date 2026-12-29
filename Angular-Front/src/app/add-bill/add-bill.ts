import { CurrencyPipe } from '@angular/common';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, map, of } from 'rxjs';
import {
  GATEWAY_BASE_URL,
  HalResponse,
  SKIP_GLOBAL_LOADER,
  STORE_CURRENCY,
  STORE_CURRENCY_DISPLAY,
} from '../model/api.model';
import { Bill, CreateBillRequest } from '../model/bill.model';
import { Customer } from '../model/customer.model';
import { Product } from '../model/product.model';
import { ToastService } from '../services/toast.service';
import { formatHttpError } from '../shared/http-error.util';
import { parseStrictWholeNumber } from '../shared/number-input.util';
import { HasUnsavedChanges } from '../shared/unsaved-changes.guard';

interface AddBillModel {
  customerId: string;
  productId: string;
  quantity: string;
}

@Component({
  selector: 'app-add-bill',
  imports: [CurrencyPipe, FormField, RouterLink],
  templateUrl: './add-bill.html',
  styleUrl: './add-bill.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class AddBill implements HasUnsavedChanges {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  public readonly currencyCode = STORE_CURRENCY;
  public readonly currencyDisplay = STORE_CURRENCY_DISPLAY;

  public readonly customers = signal<Customer[]>([]);
  public readonly products = signal<Product[]>([]);
  public readonly isLoadingOptions = signal<boolean>(true);
  public readonly optionsError = signal<string | null>(null);
  public readonly customerParamNotice = signal<string | null>(null);

  public readonly bill = signal<AddBillModel>({
    customerId: '',
    productId: '',
    quantity: '1',
  });
  public readonly submitted = signal<boolean>(false);
  public readonly reviewStep = signal<boolean>(false);
  public readonly saved = signal<boolean>(false);
  public readonly isSubmitting = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  private initialCustomerId = '';
  private pendingCustomerParam: string | null = null;

  public readonly hasInStockProducts = computed(() =>
    this.products().some((product) => (product.quantity ?? 0) > 0),
  );

  public readonly selectedProduct = computed(() => {
    const id = Number(this.bill().productId);
    if (!id) {
      return undefined;
    }
    return this.products().find((product) => product.id === id);
  });

  public readonly selectedCustomer = computed(() => {
    const id = Number(this.bill().customerId);
    if (!id) {
      return undefined;
    }
    return this.customers().find((customer) => customer.id === id);
  });

  public readonly billForm = form(this.bill, (path) => {
    required(path.customerId, { message: 'Select a customer.' });
    validate(path.customerId, ({ value }) => {
      const raw = String(value() ?? '').trim();
      if (!raw) {
        return undefined;
      }
      const id = Number(raw);
      const loaded = this.customers();
      if (loaded.length > 0 && !loaded.some((c) => c.id === id)) {
        return { kind: 'unknownCustomer', message: 'Select a valid customer from the list.' };
      }
      return undefined;
    });

    required(path.productId, { message: 'Select a product.' });
    validate(path.productId, ({ value }) => {
      const id = Number(value());
      if (!id) {
        return undefined;
      }
      const loaded = this.products();
      const match = loaded.find((p) => p.id === id);
      if (loaded.length > 0 && !match) {
        return { kind: 'unknownProduct', message: 'Select a valid product from the list.' };
      }
      if (match && match.quantity <= 0) {
        return { kind: 'outOfStock', message: `${match.name} is currently out of stock.` };
      }
      return undefined;
    });

    validate(path.quantity, ({ value }) => {
      const check = parseStrictWholeNumber(value(), 1);
      if (!check.valid) {
        if (check.reason === 'required') {
          return { kind: 'required', message: 'Enter a quantity.' };
        }
        return { kind: 'integer', message: 'Quantity must be a whole number of at least 1.' };
      }
      const product = this.selectedProduct();
      if (product && check.value > product.quantity) {
        return {
          kind: 'maxStock',
          message: `Only ${product.quantity} ${product.quantity === 1 ? 'unit' : 'units'} available on file.`,
        };
      }
      return undefined;
    });
  });

  public readonly parsedValidQuantity = computed<number | null>(() => {
    const product = this.selectedProduct();
    if (!product || product.quantity <= 0) {
      return null;
    }
    const check = parseStrictWholeNumber(this.bill().quantity, 1);
    if (!check.valid || check.value > product.quantity) {
      return null;
    }
    return check.value;
  });

  public readonly estimatedTotal = computed<number | null>(() => {
    const product = this.selectedProduct();
    const qty = this.parsedValidQuantity();
    if (!product || qty === null) {
      return null;
    }
    return product.price * qty;
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const customerId = params.get('customerId');
      if (customerId && customerId.trim()) {
        this.pendingCustomerParam = customerId.trim();
        this.applyCustomerParamIfLoaded();
      }
    });

    this.loadOptions();
  }

  public onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  public loadOptions(): void {
    this.isLoadingOptions.set(true);
    this.optionsError.set(null);

    const params = new HttpParams().set('size', '200');
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);

    forkJoin({
      customers: this.http
        .get<HalResponse<'customers', Customer>>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`, {
          params,
          context,
        })
        .pipe(
          map((response) => ({ ok: true as const, data: response._embedded?.customers ?? [] })),
          catchError((err: unknown) =>
            of({
              ok: false as const,
              error: formatHttpError(err, "Couldn't load customers."),
            }),
          ),
        ),
      products: this.http
        .get<HalResponse<'products', Product>>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`, {
          params,
          context,
        })
        .pipe(
          map((response) => ({ ok: true as const, data: response._embedded?.products ?? [] })),
          catchError((err: unknown) =>
            of({
              ok: false as const,
              error: formatHttpError(err, "Couldn't load products."),
            }),
          ),
        ),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingOptions.set(false)),
      )
      .subscribe(({ customers, products }) => {
        const errors: string[] = [];
        if (customers.ok) {
          this.customers.set(customers.data);
          this.applyCustomerParamIfLoaded();
        } else {
          errors.push('customers');
        }

        if (products.ok) {
          this.products.set(products.data);
        } else {
          errors.push('products');
        }

        if (errors.length > 0) {
          this.optionsError.set(
            `We couldn't load ${errors.join(' and ')} right now. Retry before creating an invoice.`,
          );
        }
      });
  }

  public hasUnsavedChanges(): boolean {
    if (this.saved()) {
      return false;
    }
    const current = this.bill();
    return (
      current.customerId !== this.initialCustomerId ||
      current.productId.trim().length > 0 ||
      String(current.quantity ?? '').trim() !== '1'
    );
  }

  public showFieldError(field: () => { touched: () => boolean; invalid: () => boolean }): boolean {
    return (this.submitted() || field().touched()) && field().invalid();
  }

  public onReviewSubmit(event: Event): void {
    event.preventDefault();
    if (this.isSubmitting()) {
      return;
    }
    this.submitted.set(true);

    if (!this.billForm().valid()) {
      this.reviewStep.set(false);
      this.focusFirstInvalid();
      return;
    }

    this.errorMessage.set(null);
    this.reviewStep.set(true);
  }

  public editForm(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.reviewStep.set(false);
  }

  public confirmAndCreate(addAnother = false): void {
    if (this.isSubmitting() || !this.billForm().valid()) {
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const raw = this.billForm().value();
    const payload: CreateBillRequest = {
      customerId: Number(raw.customerId),
      productId: Number(raw.productId),
      quantity: Number(raw.quantity),
    };
    const customerName = this.selectedCustomer()?.name;
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);

    this.http
      .post<Bill>(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`, payload, { context })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          const billRef = created?.id ? `Invoice #${created.id}` : 'Invoice';
          this.toast.success(
            customerName ? `${billRef} created for ${customerName}.` : `${billRef} created.`,
          );

          if (addAnother) {
            this.reviewStep.set(false);
            this.submitted.set(false);
            this.bill.update((current) => ({
              customerId: current.customerId,
              productId: '',
              quantity: '1',
            }));
            this.initialCustomerId = this.bill().customerId;
            this.saved.set(false);
          } else {
            this.saved.set(true);
            void this.router.navigateByUrl('/bills');
          }
        },
        error: (err: unknown) => {
          this.reviewStep.set(false);
          this.errorMessage.set(
            formatHttpError(err, "We couldn't create this invoice right now. Please try again."),
          );
        },
      });
  }

  private applyCustomerParamIfLoaded(): void {
    if (!this.pendingCustomerParam || this.customers().length === 0) {
      return;
    }
    const idNum = Number(this.pendingCustomerParam);
    const exists = this.customers().some((c) => c.id === idNum);
    if (exists) {
      this.initialCustomerId = this.pendingCustomerParam;
      this.bill.update((current) => ({ ...current, customerId: this.pendingCustomerParam! }));
      this.customerParamNotice.set(null);
    } else {
      this.initialCustomerId = '';
      this.bill.update((current) => ({ ...current, customerId: '' }));
      this.customerParamNotice.set(
        `Customer #${this.pendingCustomerParam} could not be found in your directory. Select a customer below.`,
      );
    }
    this.pendingCustomerParam = null;
  }

  private focusFirstInvalid(): void {
    const el = this.hostRef.nativeElement;
    if (this.billForm.customerId().invalid()) {
      el.querySelector<HTMLElement>('#billCustomer')?.focus();
    } else if (this.billForm.productId().invalid()) {
      el.querySelector<HTMLElement>('#billProduct')?.focus();
    } else if (this.billForm.quantity().invalid()) {
      el.querySelector<HTMLElement>('#billQuantity')?.focus();
    }
  }
}
