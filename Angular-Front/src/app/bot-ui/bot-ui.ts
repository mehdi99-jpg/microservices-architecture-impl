import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { BotSessionService, ChatMessage } from '../services/bot-session.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-bot-ui',
  imports: [MarkdownComponent],
  templateUrl: './bot-ui.html',
  styleUrl: './bot-ui.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BotUi {
  public readonly session = inject(BotSessionService);
  private readonly toast = inject(ToastService);

  private readonly transcriptRef = viewChild<ElementRef<HTMLElement>>('transcript');
  private readonly promptInputRef = viewChild<ElementRef<HTMLTextAreaElement>>('promptInput');

  public readonly query = signal<string>('');
  public readonly showCapabilities = signal<boolean>(false);
  public readonly composerHint = signal<string | null>(null);
  public readonly copiedMessageId = signal<number | null>(null);

  private userScrolledUp = false;

  public readonly sessionId = this.session.sessionId;
  public readonly messages = this.session.messages;
  public readonly isStreaming = this.session.isStreaming;
  public readonly connectionState = this.session.connectionState;
  public readonly liveAnnouncement = this.session.liveAnnouncement;
  public readonly pendingWritePrompt = this.session.pendingWritePrompt;

  public readonly canReset = computed(
    () => this.messages().length > 0 || this.query().trim().length > 0,
  );

  public readonly suggestions: readonly string[] = [
    'List all products in the inventory',
    'Show all registered customers',
    'Which products are low on stock?',
    'Show the most expensive product and its stock',
  ];

  constructor() {
    effect(() => {
      // Trigger auto-scroll whenever messages array or latest streamed content updates
      const list = this.messages();
      const latestContentLen = list.length > 0 ? list[list.length - 1].content.length : 0;
      if (list.length > 0 && latestContentLen >= 0 && !this.userScrolledUp) {
        queueMicrotask(() => this.scrollToBottom());
      }
    });
  }

  public onTranscriptScroll(): void {
    const el = this.transcriptRef()?.nativeElement;
    if (!el) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.userScrolledUp = distanceFromBottom > 48;
  }

  public onQueryInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.query.set(textarea.value);
    this.composerHint.set(null);
    this.autoResizeTextarea(textarea);
  }

  public onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (this.isStreaming()) {
        this.composerHint.set('Wait for the current reply to finish or click Stop first.');
        return;
      }
      this.askAgentStream();
    }
  }

  public toggleCapabilities(): void {
    this.showCapabilities.update((open) => !open);
  }

  public useSuggestion(prompt: string): void {
    if (this.isStreaming()) {
      return;
    }
    this.userScrolledUp = false;
    this.composerHint.set(null);
    this.session.requestSend(prompt, true);
  }

  public askAgentStream(): void {
    if (this.isStreaming()) {
      this.composerHint.set('Wait for the current reply to finish or click Stop first.');
      return;
    }
    const prompt = this.query().trim();
    if (!prompt) {
      return;
    }
    this.composerHint.set(null);
    this.userScrolledUp = false;

    const sentImmediately = this.session.requestSend(prompt, false);
    if (sentImmediately) {
      this.clearComposer();
    }
  }

  public confirmPendingWrite(): void {
    this.userScrolledUp = false;
    this.session.confirmPendingWrite();
    this.clearComposer();
  }

  public cancelPendingWrite(): void {
    this.session.cancelPendingWrite();
    this.promptInputRef()?.nativeElement.focus();
  }

  public stopStreaming(): void {
    this.session.stopStreaming();
  }

  public retryMessage(message: ChatMessage): void {
    this.userScrolledUp = false;
    this.session.retryMessage(message);
  }

  public resetSession(): void {
    if (!this.canReset()) {
      return;
    }
    const hadMessages = this.messages().length > 0;
    const previous = hadMessages ? this.session.captureSnapshot() : null;

    this.session.resetSession();
    this.clearComposer();
    this.composerHint.set(null);
    this.userScrolledUp = false;

    if (previous) {
      this.toast.info(
        'Started a new conversation.',
        {
          label: 'Undo',
          callback: () => this.session.restoreSnapshot(previous),
        },
        6000,
      );
    }
  }

  public async copyResponse(message: ChatMessage): Promise<void> {
    if (!message.content) {
      return;
    }
    try {
      await navigator.clipboard.writeText(message.content);
      this.copiedMessageId.set(message.id);
      setTimeout(() => {
        if (this.copiedMessageId() === message.id) {
          this.copiedMessageId.set(null);
        }
      }, 2000);
    } catch {
      this.toast.warning('Could not access clipboard in this browser.');
    }
  }

  private clearComposer(): void {
    this.query.set('');
    const el = this.promptInputRef()?.nativeElement;
    if (el) {
      el.value = '';
      el.style.height = 'auto';
    }
  }

  private autoResizeTextarea(textarea: HTMLTextAreaElement): void {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 132)}px`;
  }

  private scrollToBottom(): void {
    const el = this.transcriptRef()?.nativeElement;
    if (!el) {
      return;
    }
    el.scrollTop = el.scrollHeight;
  }
}
