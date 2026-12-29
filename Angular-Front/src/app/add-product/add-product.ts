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
import { GATEWAY_BASE_URL, SKIP_GLOBAL_LOADER, STORE_CURRENCY } from '../model/api.model';
import { Product } from '../model/product.model';
import { ToastService } from '../services/toast.service';
import { formatHttpError } from '../shared/http-error.util';
import { parseStrictPrice, parseStrictWholeNumber } from '../shared/number-input.util';
import { HasUnsavedChanges } from '../shared/unsaved-changes.guard';

interface AddProductModel {
  name: string;
  price: string;
  quantity: string;
}

@Component({
  selector: 'app-add-product',
  imports: [FormField, RouterLink],
  templateUrl: './add-product.html',
  styleUrl: './add-product.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class AddProduct implements HasUnsavedChanges {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);

  public readonly currencyCode = STORE_CURRENCY;

  public readonly product = signal<AddProductModel>({
    name: '',
    price: '',
    quantity: '',
  });
  public readonly submitted = signal<boolean>(false);
  public readonly saved = signal<boolean>(false);
  public readonly isSubmitting = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  public readonly productForm = form(this.product, (path) => {
    validate(path.name, ({ value }) => {
      const trimmed = value().trim();
      if (!trimmed) {
        return { kind: 'required', message: 'Enter a product name.' };
      }
      if (trimmed.length < 2) {
        return { kind: 'minLength', message: 'Product name must be at least 2 characters.' };
      }
      if (trimmed.length > 120) {
        return { kind: 'maxLength', message: 'Product name must be 120 characters or fewer.' };
      }
      return undefined;
    });

    validate(path.price, ({ value }) => {
      const check = parseStrictPrice(value());
      if (check.valid) {
        return undefined;
      }
      if (check.reason === 'required') {
        return { kind: 'required', message: 'Enter a unit price.' };
      }
      if (check.reason === 'decimals' || check.reason === 'format') {
        return {
          kind: 'format',
          message: 'Enter a valid price using up to 2 decimal places (for example, 1450.00 or 1450,50).',
        };
      }
      return { kind: 'min', message: `Unit price must be at least 0.01 ${this.currencyCode}.` };
    });

    validate(path.quantity, ({ value }) => {
      const check = parseStrictWholeNumber(value(), 0);
      if (check.valid) {
        return undefined;
      }
      if (check.reason === 'required') {
        return { kind: 'required', message: 'Enter a starting stock quantity (0 or more).' };
      }
      return { kind: 'integer', message: 'Stock quantity must be a whole number of 0 or more.' };
    });
  });

  public onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  public hasUnsavedChanges(): boolean {
    if (this.saved()) {
      return false;
    }
    const current = this.product();
    return (
      current.name.trim().length > 0 ||
      String(current.price ?? '').trim().length > 0 ||
      String(current.quantity ?? '').trim().length > 0
    );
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

    if (!this.productForm().valid()) {
      this.focusFirstInvalid();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    const raw = this.productForm().value();
    const parsedPrice = parseStrictPrice(raw.price);
    const parsedQty = parseStrictWholeNumber(raw.quantity, 0);

    const payload: Product = {
      name: raw.name.trim(),
      price: parsedPrice.value,
      quantity: parsedQty.value,
    };

    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .post<Product>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`, payload, { context })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.saved.set(true);
          this.toast.success(`Product "${created?.name || payload.name}" added to catalog.`);
          void this.router.navigateByUrl('/products');
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            formatHttpError(err, "We couldn't save this product right now. Please try again."),
          );
        },
      });
  }

  private focusFirstInvalid(): void {
    const el = this.hostRef.nativeElement;
    if (this.productForm.name().invalid()) {
      el.querySelector<HTMLElement>('#productName')?.focus();
    } else if (this.productForm.price().invalid()) {
      el.querySelector<HTMLElement>('#productPrice')?.focus();
    } else if (this.productForm.quantity().invalid()) {
      el.querySelector<HTMLElement>('#productQuantity')?.focus();
    }
  }
}
