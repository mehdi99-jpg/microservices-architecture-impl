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

  it('should render HAL products returned by INVENTORY-SERVICE', async () => {
    const fixture = TestBed.createComponent(Products);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    req.flush({
      _embedded: {
        products: [
          { id: 1, name: 'Computer', price: 34000, quantity: 12 },
          { id: 2, name: 'Printer', price: 1200, quantity: 6 },
        ],
      },
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Computer');
    expect(compiled.textContent).toContain('Printer');
    expect(compiled.textContent).toContain('In Stock');
    expect(compiled.textContent).toContain('Low Stock');
  });

  it('should display an error state when the gateway request fails', async () => {
    const fixture = TestBed.createComponent(Products);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`);
    req.flush('Gateway unavailable', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Could not reach Inventory Service');
  });
});
