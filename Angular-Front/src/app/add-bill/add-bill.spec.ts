import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { AddBill } from './add-bill';

describe('AddBill', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddBill],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load live customers & products, compute preview total, and POST new bill', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AddBill);
    const component = fixture.componentInstance;

    const customersReq = httpMock.expectOne(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    customersReq.flush({
      _embedded: {
        customers: [{ id: 1, name: 'Mehdi', email: 'mehdi@gmail.com' }],
      },
    });

    const productsReq = httpMock.expectOne(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    productsReq.flush({
      _embedded: {
        products: [{ id: 2, name: 'Printer', price: 1200, quantity: 10 }],
      },
    });

    expect(component.billForm().invalid()).toBe(true);

    component.bill.set({ customerId: '1', productId: '2', quantity: 3 });
    expect(component.billForm().valid()).toBe(true);
    expect(component.estimatedTotal()).toBe(3600);

    component.onSubmit(new Event('submit'));

    const postReq = httpMock.expectOne(`${GATEWAY_BASE_URL}/BILLING-SERVICE/api/bills`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ customerId: 1, productId: 2, quantity: 3 });
    postReq.flush({ id: 5, billingDate: '2026-12-28T22:00:00Z', customerId: 1 });

    expect(navigateSpy).toHaveBeenCalledWith('/bills');
  });
});
