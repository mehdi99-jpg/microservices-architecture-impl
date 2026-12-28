import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { AddProduct } from './add-product';

describe('AddProduct', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddProduct],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should start invalid until name and positive price are set', () => {
    const fixture = TestBed.createComponent(AddProduct);
    const component = fixture.componentInstance;

    expect(component.productForm().invalid()).toBe(true);

    component.product.set({ name: 'Gaming Laptop', price: 14500, quantity: 7 });
    expect(component.productForm().valid()).toBe(true);
  });

  it('should POST a valid product to INVENTORY-SERVICE via Gateway and redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AddProduct);
    const component = fixture.componentInstance;

    component.product.set({ name: 'Gaming Laptop', price: 14500, quantity: 7 });
    component.onSubmit(new Event('submit'));

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Gaming Laptop', price: 14500, quantity: 7 });
    req.flush({ id: 11, name: 'Gaming Laptop', price: 14500, quantity: 7 });

    expect(navigateSpy).toHaveBeenCalledWith('/products');
  });
});
