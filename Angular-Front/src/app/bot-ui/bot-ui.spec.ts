import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideMarkdown } from 'ngx-markdown';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { BotUi } from './bot-ui';

describe('BotUi', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BotUi],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideMarkdown()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('should preserve multi-turn history across sessions and stream chunks from /chatStream', async () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;

    component.useSuggestion('Show all registered customers');
    fixture.detectChanges();

    const firstReq = httpMock.expectOne(
      (request) =>
        request.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream` &&
        request.params.get('query') === 'Show all registered customers',
    );
    firstReq.event({
      type: HttpEventType.DownloadProgress,
      loaded: 14,
      partialText: '**Customers:** ',
    });
    firstReq.flush('**Customers:** Mehdi, Hamza');
    await fixture.whenStable();
    fixture.detectChanges();

    component.query.set('Which products are low on stock?');
    component.askAgentStream();
    fixture.detectChanges();

    const secondReq = httpMock.expectOne(
      (request) =>
        request.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream` &&
        request.params.get('query') === 'Which products are low on stock?',
    );
    secondReq.flush('Smart Phone (6 units)');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.messages().length).toBe(4);
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Mehdi, Hamza');
    expect(compiled.textContent).toContain('Smart Phone (6 units)');
  });

  it('should require confirmation for write-intent prompts before sending', () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;

    component.query.set('Create a new customer named Salma');
    component.askAgentStream();

    expect(component.pendingWritePrompt()).toBe('Create a new customer named Salma');
    httpMock.expectNone(`${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`);

    component.confirmPendingWrite();
    const req = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`);
    req.flush('Customer Salma created.');
    expect(component.pendingWritePrompt()).toBeNull();
  });

  it('should stop early streams cleanly and replace failed messages in place on Retry', async () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;

    component.useSuggestion('List all products in the inventory');
    fixture.detectChanges();

    const activeReq = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`);
    expect(component.isStreaming()).toBe(true);
    component.stopStreaming();
    expect(activeReq.cancelled).toBe(true);
    expect(component.isStreaming()).toBe(false);
    expect(component.messages().at(-1)?.status).toBe('stopped');

    // Trigger error and verify Retry replaces in-place (no stacked error cards)
    component.query.set('Show me all bills');
    component.askAgentStream();
    const errReq = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`);
    errReq.flush('Down', { status: 503, statusText: 'Service Unavailable' });

    await fixture.whenStable();
    fixture.detectChanges();
    const countBeforeRetry = component.messages().length;
    const failedMsg = component.messages().at(-1)!;
    expect(failedMsg.status).toBe('error');
    expect(component.connectionState()).toBe('unavailable');

    component.retryMessage(failedMsg);
    const retryReq = httpMock.expectOne((r) => r.url === `${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`);
    retryReq.flush('3 invoices found.');
    expect(component.messages().length).toBe(countBeforeRetry);
    expect(component.connectionState()).toBe('idle');
  });

  it('should rotate sessionId and clear transcript on resetSession when non-empty', () => {
    const fixture = TestBed.createComponent(BotUi);
    const component = fixture.componentInstance;
    const initialSession = component.sessionId();

    component.query.set('Hello');
    component.resetSession();

    expect(component.query()).toBe('');
    expect(component.messages().length).toBe(0);
    expect(component.sessionId()).not.toBe(initialSession);
  });
});
