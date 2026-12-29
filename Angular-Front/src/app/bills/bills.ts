import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient, HttpContext } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, finalize, map, of, switchMap } from 'rxjs';
import {
  GATEWAY_BASE_URL,
  SKIP_GLOBAL_LOADER,
  STORE_CURRENCY,
  STORE_CURRENCY_DISPLAY,
} from '../model/api.model';
import { Bill, ProductItem } from '../model/bill.model';
import { ToastService } from '../services/toast.service';
import { downloadCsv } from '../shared/csv-export.util';
import { formatHttpError } from '../shared/http-error.util';

export type BillSortOption = 'newest' | 'totalDesc' | 'idAsc';

@Component({
  selector: 'app-bills',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './bills.html',
  styleUrl: './bills.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class Bills {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly currencyCode = STORE_CURRENCY;
  public readonly currencyDisplay = STORE_CURRENCY_DISPLAY;

  public readonly searchTerm = signal<string>('');
  public readonly customerIdFilter = signal<number | null>(null);
  public readonly affectedOnly = signal<boolean>(false);
  public readonly sortBy = signal<BillSortOption>('newest');

  public readonly bills = signal<Bill[]>([]);
  public readonly expandedIds = signal<ReadonlySet<number>>(new Set());
  public readonly isInitialLoading = signal<boolean>(true);
  public readonly isRefreshing = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly hasFallbackDetails = computed(() =>
    this.bills().some((bill) => this.billHasFallback(bill)),
  );

  public readonly affectedCount = computed(
    () => this.bills().filter((bill) => this.billHasFallback(bill)).length,
  );

  public readonly hasActiveFilters = computed(
    () =>
      this.searchTerm().trim().length > 0 ||
      this.customerIdFilter() !== null ||
      this.affectedOnly(),
  );

  public readonly filteredCustomerDisplayName = computed<string | null>(() => {
    const id = this.customerIdFilter();
    if (id === null) {
      return null;
    }
    const match = this.bills().find((b) => b.customerId === id && !this.isFallbackCustomer(b));
    return match?.customer?.name ?? `Customer #${id}`;
  });

  public readonly visibleBills = computed<Bill[]>(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const customerId = this.customerIdFilter();
    const onlyAffected = this.affectedOnly();
    const sort = this.sortBy();

    const filtered = this.bills().filter((bill) => {
      if (customerId !== null && bill.customerId !== customerId) {
        return false;
      }
      if (onlyAffected && !this.billHasFallback(bill)) {
        return false;
      }
      if (!query) {
        return true;
      }
      const idMatch = String(bill.id ?? '').includes(query);
      const customerName = this.isFallbackCustomer(bill)
        ? `customer #${bill.customerId} unavailable`
        : (bill.customer?.name ?? '');
      const customerEmail = this.isFallbackCustomer(bill) ? '' : (bill.customer?.email ?? '');
      const customerMatch =
        customerName.toLowerCase().includes(query) ||
        customerEmail.toLowerCase().includes(query) ||
        String(bill.customerId ?? '').includes(query);
      const itemMatch = (bill.productItems ?? []).some((item) => {
        const productName = this.isFallbackProduct(item)
          ? `product #${item.productId} unavailable`
          : (item.product?.name ?? '');
        return (
          productName.toLowerCase().includes(query) || String(item.productId ?? '').includes(query)
        );
      });
      return idMatch || customerMatch || itemMatch;
    });

    return [...filtered].sort((a, b) => {
      if (sort === 'totalDesc') {
        return this.billTotal(b) - this.billTotal(a);
      }
      if (sort === 'idAsc') {
        return Number(a.id ?? 0) - Number(b.id ?? 0);
      }
      return this.safeTimestamp(b.billingDate) - this.safeTimestamp(a.billingDate);
    });
  });

  public readonly totalRevenue = computed(() => {
    const source = this.hasActiveFilters() ? this.visibleBills() : this.bills();
    return source.reduce((sum, bill) => sum + this.billTotal(bill), 0);
  });

  public readonly totalUnitsBilled = computed(() => {
    const source = this.hasActiveFilters() ? this.visibleBills() : this.bills();
    return source.reduce(
      (sum, bill) =>
        sum + (bill.productItems ?? []).reduce((itemSum, item) => itemSum + (item.quantity ?? 0), 0),
      0,
    );
  });

  public readonly allExpanded = computed(() => {
    const visible = this.visibleBills();
    if (visible.length === 0) {
      return false;
    }
    const expanded = this.expandedIds();
    return visible.every((bill) => bill.id !== undefined && expanded.has(bill.id));
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const customerIdParam = params.get('customerId');
      if (customerIdParam !== null && customerIdParam.trim() !== '') {
        const parsed = Number(customerIdParam);
        this.customerIdFilter.set(Number.isInteger(parsed) && parsed > 0 ? parsed : null);
      } else {
        this.customerIdFilter.set(null);
      }

      const q = params.get('q');
      if (q !== null) {
        this.searchTerm.set(q);
      }
    });

    this.refreshTrigger$
      .pipe(
        switchMap(() => {
          if (this.bills().length === 0) {
            this.isInitialLoading.set(true);
          } else {
            this.isRefreshing.set(true);
          }
          this.errorMessage.set(null);

          const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
          return this.http
            .get<Bill[]>(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`, { context })
            .pipe(
              map((bills) => ({ ok: true as const, bills })),
              catchError((err: unknown) =>
                of({
                  ok: false as const,
                  message: formatHttpError(
                    err,
                    "We couldn't load invoices right now. Please try again.",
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
          const hadBills = this.bills().length > 0;
          this.bills.set(result.bills);
          if (!hadBills) {
            // Default: keep the 2 newest invoices expanded for immediate scannability
            const newest = [...result.bills]
              .sort((a, b) => this.safeTimestamp(b.billingDate) - this.safeTimestamp(a.billingDate))
              .slice(0, 2)
              .map((bill) => bill.id)
              .filter((id): id is number => id !== undefined);
            this.expandedIds.set(new Set(newest));
          }
        } else {
          this.errorMessage.set(result.message);
        }
      });
  }

  public onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.hasActiveFilters()) {
      this.clearAllFilters();
      return;
    }

    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (tag !== 'input' && tag !== 'textarea' && tag !== 'select' && !target?.isContentEditable) {
        event.preventDefault();
        this.searchInput()?.nativeElement.focus();
      }
    }
  }

  public onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
    this.syncQueryParams();
  }

  public onSortChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.sortBy.set(select.value as BillSortOption);
  }

  public toggleAffectedOnly(): void {
    this.affectedOnly.update((value) => !value);
  }

  public clearCustomerFilter(): void {
    this.customerIdFilter.set(null);
    this.syncQueryParams();
  }

  public clearAllFilters(): void {
    this.searchTerm.set('');
    this.customerIdFilter.set(null);
    this.affectedOnly.set(false);
    this.syncQueryParams();
  }

  public isExpanded(billId: number | undefined): boolean {
    return billId !== undefined && this.expandedIds().has(billId);
  }

  public toggleExpand(billId: number | undefined): void {
    if (billId === undefined) {
      return;
    }
    this.expandedIds.update((current) => {
      const next = new Set(current);
      if (next.has(billId)) {
        next.delete(billId);
      } else {
        next.add(billId);
      }
      return next;
    });
  }

  public toggleExpandAll(): void {
    if (this.allExpanded()) {
      this.expandedIds.set(new Set());
    } else {
      const ids = this.visibleBills()
        .map((b) => b.id)
        .filter((id): id is number => id !== undefined);
      this.expandedIds.set(new Set(ids));
    }
  }

  public exportCsv(): void {
    const rows = this.visibleBills().map((bill) => [
      bill.id,
      this.customerLabel(bill),
      bill.billingDate ?? '',
      (bill.productItems ?? []).length,
      this.billTotal(bill),
      this.currencyCode,
    ]);
    downloadCsv(
      'ecomhub-invoices.csv',
      ['Invoice ID', 'Customer', 'Billing Date', 'Line Items', 'Total', 'Currency'],
      rows,
    );
    this.toast.info(`Exported ${rows.length} ${rows.length === 1 ? 'invoice' : 'invoices'} to CSV.`);
  }

  public refresh(): void {
    this.refreshTrigger$.next();
  }

  public lineTotal(item: ProductItem): number {
    return (item.price ?? 0) * (item.quantity ?? 0);
  }

  public billTotal(bill: Bill): number {
    return (bill.productItems ?? []).reduce((sum, item) => sum + this.lineTotal(item), 0);
  }

  public isFallbackCustomer(bill: Bill): boolean {
    return !bill.customer || bill.customer.name === 'Default Customer';
  }

  public isFallbackProduct(item: ProductItem): boolean {
    return !item.product || item.product.name === 'Default Product';
  }

  public billHasFallback(bill: Bill): boolean {
    return (
      this.isFallbackCustomer(bill) ||
      (bill.productItems ?? []).some((item) => this.isFallbackProduct(item))
    );
  }

  public customerLabel(bill: Bill): string {
    if (this.isFallbackCustomer(bill)) {
      return `Customer #${bill.customerId}`;
    }
    return bill.customer!.name;
  }

  public productLabel(item: ProductItem): string {
    if (this.isFallbackProduct(item)) {
      return `Product #${item.productId}`;
    }
    return item.product!.name;
  }

  private safeTimestamp(dateStr: string | null | undefined): number {
    if (!dateStr) {
      return 0;
    }
    const ts = new Date(dateStr).getTime();
    return Number.isFinite(ts) ? ts : 0;
  }

  private syncQueryParams(): void {
    const q = this.searchTerm().trim();
    const customerId = this.customerIdFilter();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: q || null,
        customerId: customerId ?? null,
      },
      replaceUrl: true,
    });
  }
}
