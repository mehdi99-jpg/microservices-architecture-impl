import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { ToastService } from '../services/toast.service';
import { AddBill } from './add-bill';

describe('AddBill', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddBill],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should gate estimated total on valid quantities, review first, and POST valid bills with toast', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toast, 'success');
    const fixture = TestBed.createComponent(AddBill);
    const component = fixture.componentInstance;

    const customersReq = httpMock.expectOne(
      (r) => r.url === `${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`,
    );
    customersReq.flush({
      _embedded: {
        customers: [{ id: 1, name: 'Mehdi', email: 'mehdi@gmail.com' }],
      },
    });

    const productsReq = httpMock.expectOne(
      (r) => r.url === `${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`,
    );
    productsReq.flush({
      _embedded: {
        products: [
          { id: 2, name: 'Printer', price: 1200, quantity: 5 },
          { id: 3, name: 'Empty Item', price: 500, quantity: 0 },
        ],
      },
    });

    // Overselling stock must be invalid and hide misleading total
    component.bill.set({ customerId: '1', productId: '2', quantity: '99' });
    expect(component.billForm().invalid()).toBe(true);
    expect(component.estimatedTotal()).toBeNull();

    // Unknown customer must be invalid
    component.bill.set({ customerId: '999', productId: '2', quantity: '1' });
    expect(component.billForm().invalid()).toBe(true);

    // Zero-stock item must be invalid
    component.bill.set({ customerId: '1', productId: '3', quantity: '1' });
    expect(component.billForm().invalid()).toBe(true);

    // Valid quantity within stock
    component.bill.set({ customerId: '1', productId: '2', quantity: '3' });
    expect(component.billForm().valid()).toBe(true);
    expect(component.estimatedTotal()).toBe(3600);

    // Review step prevents accidental immediate POST
    component.onReviewSubmit(new Event('submit'));
    expect(component.reviewStep()).toBe(true);

    component.confirmAndCreate(false);
    const postReq = httpMock.expectOne(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ customerId: 1, productId: 2, quantity: 3 });
    postReq.flush({ id: 5, billingDate: '2026-12-28T22:00:00Z', customerId: 1 });

    expect(toastSpy).toHaveBeenCalledWith('Invoice #5 created for Mehdi.');
    expect(navigateSpy).toHaveBeenCalledWith('/bills');
  });

  it('should surface an explicit retryable error when customer or product fetches fail', async () => {
    const fixture = TestBed.createComponent(AddBill);
    fixture.detectChanges();

    const customersReq = httpMock.expectOne(
      (r) => r.url === `${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`,
    );
    customersReq.flush('Down', { status: 503, statusText: 'Service Unavailable' });

    const productsReq = httpMock.expectOne(
      (r) => r.url === `${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`,
    );
    productsReq.flush({ _embedded: { products: [] } });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain("We couldn't load customers right now.");
    expect(compiled.textContent).toContain('Try again');
  });
});
