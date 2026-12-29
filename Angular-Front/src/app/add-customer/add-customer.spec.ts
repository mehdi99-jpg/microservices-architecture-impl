import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { ToastService } from '../services/toast.service';
import { AddCustomer } from './add-customer';

describe('AddCustomer', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddCustomer],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should accept trimmed pasted emails and reject invalid domains or whitespace names', () => {
    const fixture = TestBed.createComponent(AddCustomer);
    const component = fixture.componentInstance;

    component.customer.set({ name: '   ', email: 'youssef@gmail.com' });
    expect(component.customerForm().invalid()).toBe(true);

    component.customer.set({ name: 'Youssef', email: 'youssef@gmailcom' });
    expect(component.customerForm().invalid()).toBe(true);

    component.customer.set({ name: 'Youssef', email: '  youssef@gmail.com  ' });
    expect(component.customerForm().valid()).toBe(true);
  });

  it('should POST a valid customer, confirm with toast, and redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toast, 'success');
    const fixture = TestBed.createComponent(AddCustomer);
    const component = fixture.componentInstance;

    component.customer.set({ name: 'Youssef', email: ' youssef@gmail.com ' });
    component.onSubmit(new Event('submit'));

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Youssef', email: 'youssef@gmail.com' });
    req.flush({ id: 7, name: 'Youssef', email: 'youssef@gmail.com' });

    expect(toastSpy).toHaveBeenCalledWith('Customer "Youssef" added.');
    expect(navigateSpy).toHaveBeenCalledWith('/customers');
  });
});
