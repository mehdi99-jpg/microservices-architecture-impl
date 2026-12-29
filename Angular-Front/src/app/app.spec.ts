import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the EcomHub brand, navigation links, and auto-close mobile nav', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-text')?.textContent).toContain('EcomHub');
    expect(compiled.textContent).toContain('Products');
    expect(compiled.textContent).toContain('Customers');
    expect(compiled.textContent).toContain('Invoices');
    expect(compiled.textContent).toContain('Store Assistant');

    app.toggleMobileNav();
    expect(app.mobileNavOpen()).toBe(true);
    app.closeMobileNav();
    expect(app.mobileNavOpen()).toBe(false);
  });
});
