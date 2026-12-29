import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SKIP_GLOBAL_LOADER } from '../model/api.model';
import { LoadingService } from '../services/loading.service';
import { loadingInterceptor } from './loading.interceptor';

describe('loadingInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let loadingService: LoadingService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([loadingInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    loadingService = TestBed.inject(LoadingService);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('should toggle LoadingService for unscoped requests and skip when SKIP_GLOBAL_LOADER is set', () => {
    expect(loadingService.isLoading()).toBe(false);

    http.get('/api/test').subscribe();
    vi.advanceTimersByTime(160);
    expect(loadingService.isLoading()).toBe(true);

    httpMock.expectOne('/api/test').flush({ ok: true });
    expect(loadingService.isLoading()).toBe(false);

    http
      .get('/api/scoped', { context: new HttpContext().set(SKIP_GLOBAL_LOADER, true) })
      .subscribe();
    vi.advanceTimersByTime(200);
    expect(loadingService.isLoading()).toBe(false);
    httpMock.expectOne('/api/scoped').flush({ ok: true });
  });
});
