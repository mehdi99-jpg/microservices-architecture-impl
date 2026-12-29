import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, finalize, map, of, switchMap } from 'rxjs';
import {
  GATEWAY_BASE_URL,
  HalResponse,
  SKIP_GLOBAL_LOADER,
  STORE_CURRENCY,
  STORE_CURRENCY_DISPLAY,
} from '../model/api.model';
import { Product } from '../model/product.model';
import { ConfirmDialogService } from '../services/confirm-dialog.service';
import { ToastService } from '../services/toast.service';
import { downloadCsv } from '../shared/csv-export.util';
import { formatHttpError } from '../shared/http-error.util';
import { parseStrictPrice, parseStrictWholeNumber } from '../shared/number-input.util';

export type ProductSortKey = 'id' | 'name' | 'price' | 'quantity';
export type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'app-products',
  imports: [CurrencyPipe, DecimalPipe, RouterLink],
  templateUrl: './products.html',
  styleUrl: './products.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class Products {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly currencyCode = STORE_CURRENCY;
  public readonly currencyDisplay = STORE_CURRENCY_DISPLAY;
  public readonly lowStockThreshold = 10;
  public readonly pageSize = 20;

  public readonly searchTerm = signal<string>('');
  public readonly lowStockOnly = signal<boolean>(false);
  public readonly sortKey = signal<ProductSortKey>('id');
  public readonly sortDirection = signal<SortDirection>('asc');

  public readonly currentPage = signal<number>(0);
  public readonly totalPages = signal<number>(1);
  public readonly totalElements = signal<number>(0);

  public readonly products = signal<Product[]>([]);
  public readonly isInitialLoading = signal<boolean>(true);
  public readonly isRefreshing = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  // Edit / Restock modal state
  public readonly editingProduct = signal<Product | null>(null);
  public readonly editName = signal<string>('');
  public readonly editPrice = signal<string>('');
  public readonly editQuantity = signal<string>('');
  public readonly editError = signal<string | null>(null);
  public readonly isSavingEdit = signal<boolean>(false);
  public readonly deletingId = signal<number | null>(null);

  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly lowStockCount = computed(
    () => this.products().filter((p) => (p.quantity ?? 0) < this.lowStockThreshold).length,
  );

  public readonly hasActiveFilters = computed(
    () => this.searchTerm().trim().length > 0 || this.lowStockOnly(),
  );

  public readonly visibleProducts = computed<Product[]>(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const onlyLow = this.lowStockOnly();
    const key = this.sortKey();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    const filtered = this.products().filter((product) => {
      if (onlyLow && (product.quantity ?? 0) >= this.lowStockThreshold) {
        return false;
      }
      if (!query) {
        return true;
      }
      const name = (product.name ?? '').toLowerCase();
      return name.includes(query) || String(product.id ?? '').includes(query);
    });

    return [...filtered].sort((a, b) => {
      if (key === 'name') {
        return (a.name ?? '').localeCompare(b.name ?? '') * dir;
      }
      return (Number(a[key] ?? 0) - Number(b[key] ?? 0)) * dir;
    });
  });

  public readonly totalUnits = computed(() => {
    const source = this.hasActiveFilters() ? this.visibleProducts() : this.products();
    return source.reduce((sum, product) => sum + (product.quantity ?? 0), 0);
  });

  public readonly totalCatalogValue = computed(() => {
    const source = this.hasActiveFilters() ? this.visibleProducts() : this.products();
    return source.reduce((sum, product) => sum + (product.price ?? 0) * (product.quantity ?? 0), 0);
  });

  public readonly mobileSortValue = computed(() => `${this.sortKey()}:${this.sortDirection()}`);

  constructor() {
    this.refreshTrigger$
      .pipe(
        switchMap(() => {
          if (this.products().length === 0) {
            this.isInitialLoading.set(true);
          } else {
            this.isRefreshing.set(true);
          }
          this.errorMessage.set(null);

          const params = new HttpParams()
            .set('page', String(this.currentPage()))
            .set('size', String(this.pageSize));
          const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);

          return this.http
            .get<HalResponse<'products', Product>>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`, {
              params,
              context,
            })
            .pipe(
              map((response) => {
                const items = response._embedded?.products ?? [];
                return {
                  ok: true as const,
                  products: items,
                  totalElements: response.page?.totalElements ?? items.length,
                  totalPages: Math.max(1, response.page?.totalPages ?? 1),
                };
              }),
              catchError((err: unknown) =>
                of({
                  ok: false as const,
                  message: formatHttpError(
                    err,
                    "We couldn't load your product catalog right now. Please try again.",
                  ),
                }),
              ),
              finalize(() => {
                this.isInitialLoading.set(false);
                this.isRefreshing.set(false);
              }),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (result.ok) {
          this.products.set(result.products);
          this.totalElements.set(result.totalElements);
          this.totalPages.set(result.totalPages);
        } else {
          this.errorMessage.set(result.message);
        }
      });
  }

  public onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.editingProduct()) {
        this.closeEditDialog();
        return;
      }
      if (this.hasActiveFilters()) {
        this.clearFilters();
      }
      return;
    }

    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (
        !this.editingProduct() &&
        tag !== 'input' &&
        tag !== 'textarea' &&
        tag !== 'select' &&
        !target?.isContentEditable
      ) {
        event.preventDefault();
        this.searchInput()?.nativeElement.focus();
      }
    }
  }

  public onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  public toggleLowStockOnly(): void {
    this.lowStockOnly.update((value) => !value);
  }

  public clearFilters(): void {
    this.searchTerm.set('');
    this.lowStockOnly.set(false);
  }

  public toggleSort(key: ProductSortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDirection.set('asc');
    }
  }

  public onMobileSortChange(event: Event): void {
    const [key, dir] = (event.target as HTMLSelectElement).value.split(':') as [
      ProductSortKey,
      SortDirection,
    ];
    this.sortKey.set(key);
    this.sortDirection.set(dir);
  }

  public ariaSort(key: ProductSortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== key) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  public stockTier(quantity: number): 'out' | 'low' | 'ok' {
    if (quantity <= 0) {
      return 'out';
    }
    if (quantity < this.lowStockThreshold) {
      return 'low';
    }
    return 'ok';
  }

  public goToPage(page: number): void {
    if (page < 0 || page >= this.totalPages() || page === this.currentPage()) {
      return;
    }
    this.currentPage.set(page);
    this.refresh();
  }

  public openEditDialog(product: Product): void {
    this.editingProduct.set(product);
    this.editName.set(product.name ?? '');
    this.editPrice.set(String(product.price ?? ''));
    this.editQuantity.set(String(product.quantity ?? 0));
    this.editError.set(null);
  }

  public closeEditDialog(): void {
    if (this.isSavingEdit()) {
      return;
    }
    this.editingProduct.set(null);
    this.editError.set(null);
  }

  public adjustEditQuantity(delta: number): void {
    const parsed = parseStrictWholeNumber(this.editQuantity(), 0);
    const current = parsed.valid ? parsed.value : 0;
    this.editQuantity.set(String(Math.max(0, current + delta)));
  }

  public saveEdit(event: Event): void {
    event.preventDefault();
    const target = this.editingProduct();
    if (!target?.id) {
      return;
    }

    const name = this.editName().trim();
    if (name.length < 2 || name.length > 120) {
      this.editError.set('Product name must be between 2 and 120 characters.');
      return;
    }

    const priceCheck = parseStrictPrice(this.editPrice());
    if (!priceCheck.valid) {
      this.editError.set(
        `Enter a valid unit price of at least 0.01 ${this.currencyCode} (max 2 decimals).`,
      );
      return;
    }

    const qtyCheck = parseStrictWholeNumber(this.editQuantity(), 0);
    if (!qtyCheck.valid) {
      this.editError.set('Stock quantity must be a whole number of 0 or more.');
      return;
    }

    this.editError.set(null);
    this.isSavingEdit.set(true);

    const payload: Product = {
      id: target.id,
      name,
      price: priceCheck.value,
      quantity: qtyCheck.value,
    };

    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .put<Product>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products/${target.id}`, payload, {
        context,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSavingEdit.set(false)),
      )
      .subscribe({
        next: (updated) => {
          const saved = updated?.id ? updated : payload;
          this.products.update((list) =>
            list.map((item) => (item.id === target.id ? { ...item, ...saved } : item)),
          );
          this.editingProduct.set(null);
          this.toast.success(`Updated "${saved.name}" (${saved.quantity} in stock).`);
        },
        error: (err: unknown) => {
          this.editError.set(
            formatHttpError(err, "We couldn't update this product right now. Please try again."),
          );
        },
      });
  }

  public async deleteProduct(product: Product): Promise<void> {
    if (!product.id || this.deletingId() !== null) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Delete "${product.name}"?`,
      message: 'This permanently removes the product from your inventory catalog.',
      confirmLabel: 'Delete product',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.deletingId.set(product.id);
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .delete(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products/${product.id}`, { context })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deletingId.set(null)),
      )
      .subscribe({
        next: () => {
          this.toast.success(`Deleted "${product.name}".`);
          if (this.products().length <= 1 && this.currentPage() > 0) {
            this.currentPage.update((p) => p - 1);
          }
          this.refresh();
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            formatHttpError(err, `We couldn't delete "${product.name}" right now.`),
          );
        },
      });
  }

  public exportCsv(): void {
    const rows = this.visibleProducts().map((p) => [
      p.id ?? '',
      p.name ?? '',
      p.price ?? 0,
      this.currencyCode,
      p.quantity ?? 0,
      this.stockTier(p.quantity) === 'out'
        ? 'Out of Stock'
        : this.stockTier(p.quantity) === 'low'
          ? 'Low Stock'
          : 'In Stock',
    ]);
    downloadCsv('ecomhub-products.csv', ['ID', 'Product', 'Price', 'Currency', 'Quantity', 'Status'], rows);
    this.toast.info(`Exported ${rows.length} ${rows.length === 1 ? 'product' : 'products'} to CSV.`);
  }

  public refresh(): void {
    this.refreshTrigger$.next();
  }
}
