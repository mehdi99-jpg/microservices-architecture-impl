import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { Bills } from './bills';

describe('Bills', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Bills],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should render enriched invoices, compute totals, and flag fallback details cleanly', async () => {
    const fixture = TestBed.createComponent(Bills);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`);
    req.flush([
      {
        id: 1,
        billingDate: '2026-12-28T20:00:00.000Z',
        customerId: 1,
        customer: { id: 1, name: 'Mehdi', email: 'mehdi@gmail.com' },
        productItems: [
          {
            id: 10,
            productId: 2,
            quantity: 3,
            price: 1200,
            product: { id: 2, name: 'Printer', price: 1200, quantity: 10 },
          },
          {
            id: 11,
            productId: 9,
            quantity: 1,
            price: 500,
            product: { id: 9, name: 'Default Product', price: 0, quantity: 0 },
          },
        ],
      },
    ]);

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Invoice #1');
    expect(compiled.textContent).toContain('Mehdi');
    expect(compiled.textContent).toContain('Printer');
    expect(compiled.textContent).toContain('Product #9');
    expect(compiled.textContent).toContain('Details unavailable');
    expect(compiled.textContent).toContain("Some customer or product names couldn't be loaded");
    expect(compiled.textContent).toContain('4,100.00');
  });

  it('should show plain-language error alert without raw URLs when loading fails', async () => {
    const fixture = TestBed.createComponent(Bills);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`);
    req.flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain("Couldn't load invoices");
    expect(compiled.textContent).not.toContain('localhost:8888');
  });
});
