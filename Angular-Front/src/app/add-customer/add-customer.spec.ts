import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { AddCustomer } from './add-customer';

describe('AddCustomer', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddCustomer],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should validate required name and email format', () => {
    const fixture = TestBed.createComponent(AddCustomer);
    const component = fixture.componentInstance;

    expect(component.customerForm().invalid()).toBe(true);

    component.customer.set({ name: 'Youssef', email: 'invalid-email' });
    expect(component.customerForm().invalid()).toBe(true);

    component.customer.set({ name: 'Youssef', email: 'youssef@gmail.com' });
    expect(component.customerForm().valid()).toBe(true);
  });

  it('should POST a valid customer to CUSTOMER-SERVICE via Gateway and redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AddCustomer);
    const component = fixture.componentInstance;

    component.customer.set({ name: 'Youssef', email: 'youssef@gmail.com' });
    component.onSubmit(new Event('submit'));

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Youssef', email: 'youssef@gmail.com' });
    req.flush({ id: 7, name: 'Youssef', email: 'youssef@gmail.com' });

    expect(navigateSpy).toHaveBeenCalledWith('/customers');
  });
});
