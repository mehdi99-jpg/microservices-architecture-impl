import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { Products } from './products';

describe('Products', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Products],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render HAL products with pagination metadata, 3-tier badges, sorting, and low-stock filtering', async () => {
    const fixture = TestBed.createComponent(Products);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products` &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    req.flush({
      _embedded: {
        products: [
          { id: 1, name: 'Computer', price: 34000, quantity: 12 },
          { id: 2, name: 'Printer', price: 1200, quantity: 6 },
          { id: 3, name: 'Adapter', price: 45, quantity: 0 },
        ],
      },
      page: { size: 20, totalElements: 23, totalPages: 2, number: 0 },
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('In Stock');
    expect(compiled.textContent).toContain('Low Stock');
    expect(compiled.textContent).toContain('Out of Stock');
    expect(compiled.textContent).toContain('Page 1 of 2');

    component.toggleSort('name');
    expect(component.visibleProducts().map((p) => p.name)).toEqual(['Adapter', 'Computer', 'Printer']);

    component.toggleLowStockOnly();
    expect(component.visibleProducts().map((p) => p.name)).toEqual(['Adapter', 'Printer']);
  });

  it('should display a plain-language error state without raw URLs when loading fails', async () => {
    const fixture = TestBed.createComponent(Products);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    req.flush('Gateway unavailable', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain("Couldn't load products");
    expect(compiled.textContent).not.toContain('localhost:8888');
  });
});
