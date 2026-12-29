import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { Customers } from './customers';

describe('Customers', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Customers],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render HAL customers, support sorting, and include customer-specific invoice aria labels', async () => {
    const fixture = TestBed.createComponent(Customers);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne(
      (r) =>
        r.url === `${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers` &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '20',
    );
    req.flush({
      _embedded: {
        customers: [
          { id: 1, name: 'Mehdi', email: 'mehdi@gmail.com' },
          { id: 2, name: 'Aymane', email: 'aymane@gmail.com' },
        ],
      },
      page: { size: 20, totalElements: 2, totalPages: 1, number: 0 },
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Mehdi');
    expect(compiled.querySelector('a[aria-label="View invoices for Mehdi"]')).not.toBeNull();
    expect(compiled.querySelector('a[aria-label="Create invoice for Mehdi"]')).not.toBeNull();

    component.toggleSort('name');
    expect(component.visibleCustomers().map((c) => c.name)).toEqual(['Aymane', 'Mehdi']);
  });

  it('should display a plain-language error state when loading fails', async () => {
    const fixture = TestBed.createComponent(Customers);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    req.flush('Service down', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain("Couldn't load customers");
    expect(compiled.textContent).not.toContain('localhost:8888');
  });
});
