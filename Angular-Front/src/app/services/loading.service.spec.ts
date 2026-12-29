import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { LoadingService } from './loading.service';

describe('LoadingService', () => {
  let service: LoadingService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LoadingService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should start with isLoading false and avoid flashing on fast requests', () => {
    expect(service.isLoading()).toBe(false);

    service.show();
    vi.advanceTimersByTime(50);
    service.hide();
    vi.advanceTimersByTime(200);
    expect(service.isLoading()).toBe(false);
  });

  it('should track concurrent requests accurately after the delay threshold', () => {
    service.show();
    service.show();
    vi.advanceTimersByTime(160);
    expect(service.isLoading()).toBe(true);

    service.hide();
    expect(service.isLoading()).toBe(true);

    service.hide();
    expect(service.isLoading()).toBe(false);

    service.hide();
    expect(service.isLoading()).toBe(false);
  });
});
