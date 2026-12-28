import { AsyncPipe, CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, map, Observable, of, switchMap } from 'rxjs';
import { GATEWAY_BASE_URL, HalResponse, RequestStatus } from '../model/api.model';
import { Product, ProductListState } from '../model/product.model';
import { LoadingService } from '../services/loading.service';

@Component({
  selector: 'app-products',
  imports: [AsyncPipe, CurrencyPipe, DecimalPipe, RouterLink],
  templateUrl: './products.html',
  styleUrl: './products.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Products {
  private readonly http = inject(HttpClient);
  public readonly loadService = inject(LoadingService);
  protected readonly RequestStatus = RequestStatus;

  public readonly searchTerm = signal<string>('');
  private readonly refreshTrigger$ = new BehaviorSubject<void>(undefined);

  public readonly products$: Observable<ProductListState> = this.refreshTrigger$.pipe(
    switchMap(() =>
      this.http
        .get<HalResponse<'products', Product>>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`)
        .pipe(
          map(
            (response): ProductListState => ({
              status: RequestStatus.SUCCESS,
              products: response._embedded?.products ?? [],
            }),
          ),
          catchError((err: { message?: string }) =>
            of<ProductListState>({
              status: RequestStatus.ERROR,
              errorMessage:
                err?.message ||
                'Unable to load inventory products from the API Gateway. Make sure gateway-service and inventory-service are running.',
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

  public filterProducts(products: Product[]): Product[] {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return products;
    }
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        String(product.id ?? '').includes(query),
    );
  }

  public totalUnits(products: Product[]): number {
    return products.reduce((sum, product) => sum + (product.quantity ?? 0), 0);
  }

  public totalCatalogValue(products: Product[]): number {
    return products.reduce(
      (sum, product) => sum + (product.price ?? 0) * (product.quantity ?? 0),
      0,
    );
  }
}
