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

  it('should render HAL customers returned by CUSTOMER-SERVICE', async () => {
    const fixture = TestBed.createComponent(Customers);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    req.flush({
      _embedded: {
        customers: [
          { id: 1, name: 'Mehdi', email: 'mehdi@gmail.com' },
          { id: 2, name: 'Zineb', email: 'zineb@gmail.com' },
        ],
      },
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Mehdi');
    expect(compiled.textContent).toContain('zineb@gmail.com');
  });

  it('should display an error state when CUSTOMER-SERVICE is unreachable', async () => {
    const fixture = TestBed.createComponent(Customers);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${GATEWAY_BASE_URL}/CUSTOMER-SERVICE/customers`);
    req.flush('Service down', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Could not reach Customer Service');
  });
});
