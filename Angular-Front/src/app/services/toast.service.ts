import { Injectable, signal } from '@angular/core';

export interface ToastAction {
  readonly label: string;
  readonly callback: () => void;
}

export interface ToastMessage {
  readonly id: number;
  readonly text: string;
  readonly tone: 'success' | 'info' | 'warning';
  readonly action?: ToastAction;
}

interface ToastTimerState {
  handle: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  private readonly items = signal<ToastMessage[]>([]);
  private readonly timers = new Map<number, ToastTimerState>();

  public readonly toasts = this.items.asReadonly();

  public success(text: string, action?: ToastAction, durationMs = 5000): number {
    return this.push(text, 'success', action, durationMs);
  }

  public info(text: string, action?: ToastAction, durationMs = 5000): number {
    return this.push(text, 'info', action, durationMs);
  }

  public warning(text: string, action?: ToastAction, durationMs = 6000): number {
    return this.push(text, 'warning', action, durationMs);
  }

  public triggerAction(toast: ToastMessage): void {
    if (!toast.action) {
      return;
    }
    const callback = toast.action.callback;
    this.dismiss(toast.id);
    callback();
  }

  public pause(id: number): void {
    const state = this.timers.get(id);
    if (!state || state.handle === null) {
      return;
    }
    clearTimeout(state.handle);
    state.handle = null;
    const elapsed = Date.now() - state.startedAt;
    state.remainingMs = Math.max(1200, state.remainingMs - elapsed);
  }

  public resume(id: number): void {
    const state = this.timers.get(id);
    if (!state || state.handle !== null) {
      return;
    }
    state.startedAt = Date.now();
    state.handle = setTimeout(() => this.dismiss(id), state.remainingMs);
  }

  public dismiss(id: number): void {
    const state = this.timers.get(id);
    if (state?.handle) {
      clearTimeout(state.handle);
    }
    this.timers.delete(id);
    this.items.update((list) => list.filter((item) => item.id !== id));
  }

  private push(
    text: string,
    tone: ToastMessage['tone'],
    action?: ToastAction,
    durationMs = 5000,
  ): number {
    const id = this.nextId++;
    this.items.update((list) => [...list, { id, text, tone, action }]);

    const state: ToastTimerState = {
      handle: null,
      startedAt: Date.now(),
      remainingMs: durationMs,
    };
    state.handle = setTimeout(() => this.dismiss(id), durationMs);
    this.timers.set(id, state);
    return id;
  }
}
