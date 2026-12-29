import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { ToastService } from '../services/toast.service';
import { AddProduct } from './add-product';

describe('AddProduct', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let toast: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddProduct],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should support comma decimals and zero-stock items while rejecting scientific notation and fractional qty', () => {
    const fixture = TestBed.createComponent(AddProduct);
    const component = fixture.componentInstance;

    expect(component.product().price).toBe('');
    expect(component.product().quantity).toBe('');
    expect(component.productForm().invalid()).toBe(true);

    component.product.set({ name: '   ', price: '10', quantity: '2' });
    expect(component.productForm().invalid()).toBe(true);

    component.product.set({ name: 'USB Cable', price: '1e5', quantity: '2' });
    expect(component.productForm().invalid()).toBe(true);

    component.product.set({ name: 'USB Cable', price: '0.99', quantity: '1.5' });
    expect(component.productForm().invalid()).toBe(true);

    component.product.set({ name: 'USB Cable', price: '1450,50', quantity: '0' });
    expect(component.productForm().valid()).toBe(true);
  });

  it('should POST a valid product with normalized comma decimal, confirm with toast, and redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const toastSpy = vi.spyOn(toast, 'success');
    const fixture = TestBed.createComponent(AddProduct);
    const component = fixture.componentInstance;

    component.product.set({ name: 'Gaming Laptop', price: '14500,50', quantity: '7' });
    component.onSubmit(new Event('submit'));

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Gaming Laptop', price: 14500.5, quantity: 7 });
    req.flush({ id: 11, name: 'Gaming Laptop', price: 14500.5, quantity: 7 });

    expect(toastSpy).toHaveBeenCalledWith('Product "Gaming Laptop" added to catalog.');
    expect(navigateSpy).toHaveBeenCalledWith('/products');
  });
});
