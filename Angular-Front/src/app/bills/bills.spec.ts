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

  it('should render enriched bills and compute line/invoice totals', async () => {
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
        ],
      },
    ]);

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Bill #1');
    expect(compiled.textContent).toContain('Mehdi');
    expect(compiled.textContent).toContain('Printer');
    expect(compiled.textContent).toContain('3,600.00');
  });

  it('should show error alert when BILLING-SERVICE is unavailable', async () => {
    const fixture = TestBed.createComponent(Bills);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`);
    req.flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Could not reach Billing Service');
  });
});
