import { AsyncPipe, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, map, Observable, of, switchMap } from 'rxjs';
import { GATEWAY_BASE_URL, RequestStatus } from '../model/api.model';
import { Bill, BillListState, ProductItem } from '../model/bill.model';
import { LoadingService } from '../services/loading.service';

@Component({
  selector: 'app-bills',
  imports: [AsyncPipe, CurrencyPipe, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './bills.html',
  styleUrl: './bills.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bills {
  private readonly http = inject(HttpClient);
  public readonly loadService = inject(LoadingService);
  protected readonly RequestStatus = RequestStatus;

  public readonly searchTerm = signal<string>('');
  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly bills$: Observable<BillListState> = this.refreshTrigger$.pipe(
    switchMap(() =>
      this.http.get<Bill[]>(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`).pipe(
        map(
          (bills): BillListState => ({
            status: RequestStatus.SUCCESS,
            bills,
          }),
        ),
        catchError((err: { message?: string }) =>
          of<BillListState>({
            status: RequestStatus.ERROR,
            errorMessage:
              err?.message ||
              'Unable to load bills from the API Gateway. Make sure gateway-service and billing-service are running.',
          }),
        ),
      ),
    ),
  );

  public onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  public refresh(): void {
    this.refreshTrigger$.next();
  }

  public filterBills(bills: Bill[]): Bill[] {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return bills;
    }
    return bills.filter((bill) => {
      const idMatch = String(bill.id ?? '').includes(query);
      const customerMatch =
        (bill.customer?.name ?? '').toLowerCase().includes(query) ||
        (bill.customer?.email ?? '').toLowerCase().includes(query);
      const itemMatch = (bill.productItems ?? []).some((item) =>
        (item.product?.name ?? '').toLowerCase().includes(query),
      );
      return idMatch || customerMatch || itemMatch;
    });
  }

  public lineTotal(item: ProductItem): number {
    return (item.price ?? 0) * (item.quantity ?? 0);
  }

  public billTotal(bill: Bill): number {
    return (bill.productItems ?? []).reduce((sum, item) => sum + this.lineTotal(item), 0);
  }

  public totalRevenue(bills: Bill[]): number {
    return bills.reduce((sum, bill) => sum + this.billTotal(bill), 0);
  }

  public totalUnitsBilled(bills: Bill[]): number {
    return bills.reduce(
      (sum, bill) =>
        sum + (bill.productItems ?? []).reduce((itemSum, item) => itemSum + (item.quantity ?? 0), 0),
      0,
    );
  }

  public isFallbackCustomer(bill: Bill): boolean {
    return bill.customer?.name === 'Default Customer';
  }

  public isFallbackProduct(item: ProductItem): boolean {
    return item.product?.name === 'Default Product';
  }
}
