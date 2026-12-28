import { AsyncPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, map, Observable, of, switchMap } from 'rxjs';
import { GATEWAY_BASE_URL, HalResponse, RequestStatus } from '../model/api.model';
import { Customer, CustomerListState } from '../model/customer.model';
import { LoadingService } from '../services/loading.service';

@Component({
  selector: 'app-customers',
  imports: [AsyncPipe, RouterLink],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Customers {
  private readonly http = inject(HttpClient);
  public readonly loadService = inject(LoadingService);
  protected readonly RequestStatus = RequestStatus;

  public readonly searchTerm = signal<string>('');
  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly customers$: Observable<CustomerListState> = this.refreshTrigger$.pipe(
    switchMap(() =>
      this.http
        .get<HalResponse<'customers', Customer>>(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`)
        .pipe(
          map(
            (response): CustomerListState => ({
              status: RequestStatus.SUCCESS,
              customers: response._embedded?.customers ?? [],
            }),
          ),
          catchError((err: { message?: string }) =>
            of<CustomerListState>({
              status: RequestStatus.ERROR,
              errorMessage:
                err?.message ||
                'Unable to load customers from the API Gateway. Make sure gateway-service and customer-service are running.',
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

  public filterCustomers(customers: Customer[]): Customer[] {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return customers;
    }
    return customers.filter(
      (customer) =>
        customer.name.toLowerCase().includes(query) ||
        customer.email.toLowerCase().includes(query) ||
        String(customer.id ?? '').includes(query),
    );
  }

  public initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }

  public distinctDomains(customers: Customer[]): number {
    return new Set(
      customers
        .map((c) => c.email.split('@')[1]?.toLowerCase())
        .filter((domain): domain is string => Boolean(domain)),
    ).size;
  }
}
