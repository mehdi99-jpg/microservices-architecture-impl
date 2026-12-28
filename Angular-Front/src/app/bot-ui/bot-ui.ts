import { AsyncPipe } from '@angular/common';
import {
  HttpClient,
  HttpDownloadProgressEvent,
  HttpEventType,
  HttpParams,
} from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { catchError, filter, map, Observable, of } from 'rxjs';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { LoadingService } from '../services/loading.service';

export interface BotStreamEvent {
  type: 'Sent' | 'Response' | 'Error' | 'Other';
  content?: string;
}

@Component({
  selector: 'app-bot-ui',
  imports: [AsyncPipe, MarkdownComponent],
  templateUrl: './bot-ui.html',
  styleUrl: './bot-ui.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BotUi {
  private readonly http = inject(HttpClient);
  public readonly loadService = inject(LoadingService);

  public readonly query = signal<string>('');
  public readonly lastPrompt = signal<string>('');
  public readonly sessionId = signal<string>(this.createSessionId());
  public response$?: Observable<BotStreamEvent>;

  public readonly suggestions: readonly string[] = [
    'List all products in the inventory',
    'Show all registered customers',
    "Find Mehdi's customer id and show all of his bills",
    'Which product is the most expensive and how many are in stock?',
  ];

  public onQueryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query.set(input.value);
  }

  public useSuggestion(prompt: string): void {
    this.query.set(prompt);
    this.askAgentStream();
  }

  public resetSession(): void {
    this.sessionId.set(this.createSessionId());
    this.lastPrompt.set('');
    this.query.set('');
    this.response$ = undefined;
  }

  public askAgent(): void {
    const prompt = this.query().trim();
    if (!prompt) {
      return;
    }

    this.lastPrompt.set(prompt);
    const params = new HttpParams().set('query', prompt).set('sessionId', this.sessionId());

    this.response$ = this.http
      .get(`${GATEWAY_BASE_URL}/ECOM-BOT/chat`, {
        params,
        responseType: 'text',
      })
      .pipe(
        map((content): BotStreamEvent => ({ type: 'Response', content })),
        catchError((err: { message?: string }) =>
          of<BotStreamEvent>({
            type: 'Error',
            content:
              err?.message ||
              'Unable to reach E-Commerce AI Assistant. Make sure ecom-bot, gateway-service, and Ollama are running.',
          }),
        ),
      );
  }

  public askAgentStream(): void {
    const prompt = this.query().trim();
    if (!prompt) {
      return;
    }

    this.lastPrompt.set(prompt);
    const params = new HttpParams().set('query', prompt).set('sessionId', this.sessionId());

    this.response$ = this.http
      .get(`${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`, {
        params,
        responseType: 'text',
        observe: 'events',
        reportProgress: true,
      })
      .pipe(
        map((event): BotStreamEvent => {
          switch (event.type) {
            case HttpEventType.Sent:
              return { type: 'Sent' };
            case HttpEventType.DownloadProgress:
              return {
                type: 'Response',
                content: (event as HttpDownloadProgressEvent).partialText ?? '',
              };
            case HttpEventType.Response:
              return { type: 'Response', content: event.body ?? '' };
            default:
              return { type: 'Other' };
          }
        }),
        filter((event) => event.type !== 'Other'),
        catchError((err: { message?: string }) =>
          of<BotStreamEvent>({
            type: 'Error',
            content:
              err?.message ||
              'Unable to reach E-Commerce AI Assistant. Make sure ecom-bot, gateway-service, and Ollama are running.',
          }),
        ),
      );
  }

  private createSessionId(): string {
    return `angular-web-${Math.random().toString(36).slice(2, 10)}`;
  }
}
