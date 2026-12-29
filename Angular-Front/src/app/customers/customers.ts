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
import { GATEWAY_BASE_URL, HalResponse, SKIP_GLOBAL_LOADER } from '../model/api.model';
import { Customer } from '../model/customer.model';
import { ConfirmDialogService } from '../services/confirm-dialog.service';
import { ToastService } from '../services/toast.service';
import { downloadCsv } from '../shared/csv-export.util';
import { formatHttpError } from '../shared/http-error.util';
import { isValidTrimmedEmail } from '../shared/number-input.util';

export type CustomerSortKey = 'id' | 'name' | 'email';
export type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'app-customers',
  imports: [RouterLink],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class Customers {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly pageSize = 20;

  public readonly searchTerm = signal<string>('');
  public readonly sortKey = signal<CustomerSortKey>('id');
  public readonly sortDirection = signal<SortDirection>('asc');

  public readonly currentPage = signal<number>(0);
  public readonly totalPages = signal<number>(1);
  public readonly totalElements = signal<number>(0);

  public readonly customers = signal<Customer[]>([]);
  public readonly isInitialLoading = signal<boolean>(true);
  public readonly isRefreshing = signal<boolean>(false);
  public readonly errorMessage = signal<string | null>(null);

  // Edit modal state
  public readonly editingCustomer = signal<Customer | null>(null);
  public readonly editName = signal<string>('');
  public readonly editEmail = signal<string>('');
  public readonly editError = signal<string | null>(null);
  public readonly isSavingEdit = signal<boolean>(false);
  public readonly deletingId = signal<number | null>(null);

  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly hasActiveSearch = computed(() => this.searchTerm().trim().length > 0);
  public readonly mobileSortValue = computed(() => `${this.sortKey()}:${this.sortDirection()}`);

  public readonly visibleCustomers = computed<Customer[]>(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const key = this.sortKey();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    const filtered = this.customers().filter((customer) => {
      if (!query) {
        return true;
      }
      const name = (customer.name ?? '').toLowerCase();
      const email = (customer.email ?? '').toLowerCase();
      return name.includes(query) || email.includes(query) || String(customer.id ?? '').includes(query);
    });

    return [...filtered].sort((a, b) => {
      if (key === 'id') {
        return (Number(a.id ?? 0) - Number(b.id ?? 0)) * dir;
      }
      return (a[key] ?? '').localeCompare(b[key] ?? '') * dir;
    });
  });

  constructor() {
    this.refreshTrigger$
      .pipe(
        switchMap(() => {
          if (this.customers().length === 0) {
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
            .get<HalResponse<'customers', Customer>>(
              `${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`,
              { params, context },
            )
            .pipe(
              map((response) => {
                const items = response._embedded?.customers ?? [];
                return {
                  ok: true as const,
                  customers: items,
                  totalElements: response.page?.totalElements ?? items.length,
                  totalPages: Math.max(1, response.page?.totalPages ?? 1),
                };
              }),
              catchError((err: unknown) =>
                of({
                  ok: false as const,
                  message: formatHttpError(
                    err,
                    "We couldn't load your customer directory right now. Please try again.",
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
          this.customers.set(result.customers);
          this.totalElements.set(result.totalElements);
          this.totalPages.set(result.totalPages);
        } else {
          this.errorMessage.set(result.message);
        }
      });
  }

  public onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.editingCustomer()) {
        this.closeEditDialog();
        return;
      }
      if (this.hasActiveSearch()) {
        this.clearSearch();
      }
      return;
    }

    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      if (
        !this.editingCustomer() &&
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

  public clearSearch(): void {
    this.searchTerm.set('');
  }

  public toggleSort(key: CustomerSortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDirection.set('asc');
    }
  }

  public onMobileSortChange(event: Event): void {
    const [key, dir] = (event.target as HTMLSelectElement).value.split(':') as [
      CustomerSortKey,
      SortDirection,
    ];
    this.sortKey.set(key);
    this.sortDirection.set(dir);
  }

  public ariaSort(key: CustomerSortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== key) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  public goToPage(page: number): void {
    if (page < 0 || page >= this.totalPages() || page === this.currentPage()) {
      return;
    }
    this.currentPage.set(page);
    this.refresh();
  }

  public openEditDialog(customer: Customer): void {
    this.editingCustomer.set(customer);
    this.editName.set(customer.name ?? '');
    this.editEmail.set(customer.email ?? '');
    this.editError.set(null);
  }

  public closeEditDialog(): void {
    if (this.isSavingEdit()) {
      return;
    }
    this.editingCustomer.set(null);
    this.editError.set(null);
  }

  public saveEdit(event: Event): void {
    event.preventDefault();
    const target = this.editingCustomer();
    if (!target?.id) {
      return;
    }

    const name = this.editName().trim();
    const email = this.editEmail().trim();

    if (name.length < 2 || name.length > 120) {
      this.editError.set('Full name must be between 2 and 120 characters.');
      return;
    }
    if (!isValidTrimmedEmail(email) || email.length > 254) {
      this.editError.set('Enter a valid email address (for example, name@example.com).');
      return;
    }

    this.editError.set(null);
    this.isSavingEdit.set(true);

    const payload: Customer = { id: target.id, name, email };
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .put<Customer>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers/${target.id}`, payload, {
        context,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSavingEdit.set(false)),
      )
      .subscribe({
        next: (updated) => {
          const saved = updated?.id ? updated : payload;
          this.customers.update((list) =>
            list.map((item) => (item.id === target.id ? { ...item, ...saved } : item)),
          );
          this.editingCustomer.set(null);
          this.toast.success(`Updated customer "${saved.name}".`);
        },
        error: (err: unknown) => {
          this.editError.set(
            formatHttpError(err, "We couldn't update this customer right now. Please try again."),
          );
        },
      });
  }

  public async deleteCustomer(customer: Customer): Promise<void> {
    if (!customer.id || this.deletingId() !== null) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: `Delete "${customer.name}"?`,
      message: 'This permanently removes the customer record from your directory.',
      confirmLabel: 'Delete customer',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.deletingId.set(customer.id);
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);
    this.http
      .delete(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers/${customer.id}`, { context })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deletingId.set(null)),
      )
      .subscribe({
        next: () => {
          this.toast.success(`Deleted customer "${customer.name}".`);
          if (this.customers().length <= 1 && this.currentPage() > 0) {
            this.currentPage.update((p) => p - 1);
          }
          this.refresh();
        },
        error: (err: unknown) => {
          this.errorMessage.set(
            formatHttpError(err, `We couldn't delete "${customer.name}" right now.`),
          );
        },
      });
  }

  public exportCsv(): void {
    const rows = this.visibleCustomers().map((c) => [c.id ?? '', c.name ?? '', c.email ?? '']);
    downloadCsv('ecomhub-customers.csv', ['ID', 'Name', 'Email'], rows);
    this.toast.info(`Exported ${rows.length} ${rows.length === 1 ? 'customer' : 'customers'} to CSV.`);
  }

  public refresh(): void {
    this.refreshTrigger$.next();
  }

  public initials(name: string | null | undefined): string {
    const chars = (name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
      .join('');
    return chars || '?';
  }
}
