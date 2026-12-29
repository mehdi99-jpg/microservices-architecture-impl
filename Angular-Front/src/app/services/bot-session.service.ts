import {
  HttpClient,
  HttpContext,
  HttpDownloadProgressEvent,
  HttpEventType,
  HttpParams,
} from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { GATEWAY_BASE_URL, SKIP_GLOBAL_LOADER } from '../model/api.model';
import { formatHttpError } from '../shared/http-error.util';

export interface ChatMessage {
  readonly id: number;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly prompt?: string;
  readonly status?: 'streaming' | 'done' | 'stopped' | 'error' | 'empty';
}

export interface ChatSessionSnapshot {
  readonly sessionId: string;
  readonly messages: ChatMessage[];
  readonly nextMessageId: number;
}

const STORAGE_KEY = 'ecomhub.assistant.session.v1';

const WRITE_INTENT_REGEX =
  /\b(add|create|insert|new|register|update|edit|change|set|restock|increase|decrease|delete|remove|drop|bill|invoice)\b/i;

@Injectable({
  providedIn: 'root',
})
export class BotSessionService {
  private readonly http = inject(HttpClient);

  private nextMessageId = 1;
  private activeStreamSub?: Subscription;

  public readonly sessionId = signal<string>(this.createSessionId());
  public readonly messages = signal<ChatMessage[]>([]);
  public readonly isStreaming = signal<boolean>(false);
  public readonly connectionState = signal<'idle' | 'responding' | 'unavailable'>('idle');
  public readonly liveAnnouncement = signal<string>('');
  public readonly pendingWritePrompt = signal<string | null>(null);

  constructor() {
    this.restoreFromStorage();
  }

  public looksLikeWriteIntent(prompt: string): boolean {
    const trimmed = prompt.trim();
    if (!trimmed) {
      return false;
    }
    // Pure read-only questions starting with list/show/find/what/which/how don't mutate records
    if (/^(list|show|find|get|search|what|which|who|how many|tell me)\b/i.test(trimmed)) {
      return false;
    }
    return WRITE_INTENT_REGEX.test(trimmed);
  }

  public requestSend(prompt: string, confirmedWrite = false): boolean {
    const trimmed = prompt.trim();
    if (!trimmed || this.isStreaming()) {
      return false;
    }
    if (!confirmedWrite && this.looksLikeWriteIntent(trimmed)) {
      this.pendingWritePrompt.set(trimmed);
      return false;
    }
    this.pendingWritePrompt.set(null);
    this.sendPrompt(trimmed, null);
    return true;
  }

  public confirmPendingWrite(): void {
    const pending = this.pendingWritePrompt();
    if (!pending) {
      return;
    }
    this.pendingWritePrompt.set(null);
    this.sendPrompt(pending, null);
  }

  public cancelPendingWrite(): void {
    this.pendingWritePrompt.set(null);
  }

  public retryMessage(message: ChatMessage): void {
    if (!message.prompt || this.isStreaming()) {
      return;
    }
    this.sendPrompt(message.prompt, message.id);
  }

  public stopStreaming(): void {
    if (!this.activeStreamSub) {
      return;
    }
    this.activeStreamSub.unsubscribe();
    this.activeStreamSub = undefined;
    this.isStreaming.set(false);
    this.connectionState.set('idle');

    this.messages.update((list) =>
      list.map((msg) => (msg.status === 'streaming' ? { ...msg, status: 'stopped' } : msg)),
    );
    this.liveAnnouncement.set('Assistant response stopped.');
    this.persistToStorage();
  }

  public captureSnapshot(): ChatSessionSnapshot {
    return {
      sessionId: this.sessionId(),
      messages: [...this.messages()],
      nextMessageId: this.nextMessageId,
    };
  }

  public restoreSnapshot(snapshot: ChatSessionSnapshot): void {
    this.stopStreaming();
    this.pendingWritePrompt.set(null);
    this.sessionId.set(snapshot.sessionId);
    this.messages.set([...snapshot.messages]);
    this.nextMessageId = snapshot.nextMessageId;
    this.connectionState.set('idle');
    this.persistToStorage();
  }

  public resetSession(): void {
    this.stopStreaming();
    this.pendingWritePrompt.set(null);
    this.sessionId.set(this.createSessionId());
    this.messages.set([]);
    this.connectionState.set('idle');
    this.liveAnnouncement.set('Started a new chat session.');
    this.persistToStorage();
  }

  private sendPrompt(prompt: string, replaceAssistantId: number | null): void {
    this.activeStreamSub?.unsubscribe();

    let assistantId: number;
    if (replaceAssistantId !== null) {
      assistantId = replaceAssistantId;
      this.updateAssistant(assistantId, { content: '', status: 'streaming' });
    } else {
      const userMessage: ChatMessage = {
        id: this.nextMessageId++,
        role: 'user',
        content: prompt,
      };
      assistantId = this.nextMessageId++;
      this.messages.update((list) => [
        ...list,
        userMessage,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          prompt,
          status: 'streaming',
        },
      ]);
    }

    this.isStreaming.set(true);
    this.connectionState.set('responding');
    this.liveAnnouncement.set('Store Assistant is responding.');
    this.persistToStorage();

    const params = new HttpParams().set('query', prompt).set('sessionId', this.sessionId());
    const context = new HttpContext().set(SKIP_GLOBAL_LOADER, true);

    this.activeStreamSub = this.http
      .get(`${GATEWAY_BASE_URL}/ECOM-BOT/chatStream`, {
        params,
        context,
        responseType: 'text',
        observe: 'events',
        reportProgress: true,
      })
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.DownloadProgress) {
            const partial = (event as HttpDownloadProgressEvent).partialText ?? '';
            this.updateAssistant(assistantId, { content: partial, status: 'streaming' });
          } else if (event.type === HttpEventType.Response) {
            const body = (event.body ?? '').trim();
            this.updateAssistant(assistantId, {
              content: body,
              status: body ? 'done' : 'empty',
            });
            this.isStreaming.set(false);
            this.connectionState.set('idle');
            this.activeStreamSub = undefined;
            this.liveAnnouncement.set(
              body
                ? 'Store Assistant finished replying.'
                : 'Store Assistant returned an empty response.',
            );
            this.persistToStorage();
          }
        },
        error: (err: unknown) => {
          const readable = formatHttpError(
            err,
            'The assistant could not answer right now. Please try again.',
          );
          this.updateAssistant(assistantId, { content: readable, status: 'error' });
          this.isStreaming.set(false);
          this.connectionState.set('unavailable');
          this.activeStreamSub = undefined;
          this.liveAnnouncement.set(`Store Assistant error: ${readable}`);
          this.persistToStorage();
        },
      });
  }

  private updateAssistant(id: number, patch: Partial<ChatMessage>): void {
    this.messages.update((list) =>
      list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  private persistToStorage(): void {
    try {
      const sanitized = this.messages().map((m) =>
        m.status === 'streaming' ? { ...m, status: 'stopped' as const } : m,
      );
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          sessionId: this.sessionId(),
          messages: sanitized,
          nextMessageId: this.nextMessageId,
        }),
      );
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  private restoreFromStorage(): void {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<ChatSessionSnapshot>;
      if (typeof parsed.sessionId === 'string' && parsed.sessionId.trim()) {
        this.sessionId.set(parsed.sessionId);
      }
      if (Array.isArray(parsed.messages)) {
        this.messages.set(parsed.messages);
        const maxId = parsed.messages.reduce((max, item) => Math.max(max, item.id ?? 0), 0);
        this.nextMessageId = Math.max(parsed.nextMessageId ?? 1, maxId + 1);
      }
    } catch {
      // Ignore malformed session cache
    }
  }

  private createSessionId(): string {
    return `angular-web-${Math.random().toString(36).slice(2, 10)}`;
  }
}
