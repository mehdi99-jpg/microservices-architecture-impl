import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideMarkdown } from 'ngx-markdown';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { BotUi } from './bot-ui';

describe('BotUi', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BotUi],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideMarkdown()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should send query with sessionId to ECOM-BOT /chat and render Markdown response', async () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;

    component.useSuggestion('Show all registered customers');
    fixture.detectChanges();

    const expectedSession = component.sessionId();
    const req = httpMock.expectOne(
      (request) =>
        request.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chat` &&
        request.params.get('query') === 'Show all registered customers' &&
        request.params.get('sessionId') === expectedSession,
    );
    expect(req.request.responseType).toBe('text');
    req.flush('**Customers:** Mehdi, Hamza');

    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Mehdi, Hamza');
  });

  it('should rotate sessionId and clear state on resetSession', () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;
    const initialSession = component.sessionId();

    component.query.set('Hello');
    component.resetSession();

    expect(component.query()).toBe('');
    expect(component.lastPrompt()).toBe('');
    expect(component.sessionId()).not.toBe(initialSession);
  });
});
