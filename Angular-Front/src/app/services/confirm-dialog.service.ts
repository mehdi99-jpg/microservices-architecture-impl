import { Injectable, signal } from '@angular/core';

export interface ConfirmDialogOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly tone?: 'primary' | 'danger';
}

export interface ActiveConfirmDialog {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly tone: 'primary' | 'danger';
}

@Injectable({
  providedIn: 'root',
})
export class ConfirmDialogService {
  private resolver: ((accepted: boolean) => void) | null = null;
  private readonly dialogState = signal<ActiveConfirmDialog | null>(null);

  public readonly activeDialog = this.dialogState.asReadonly();

  public confirm(options: ConfirmDialogOptions): Promise<boolean> {
    if (this.resolver) {
      this.resolver(false);
      this.resolver = null;
    }

    this.dialogState.set({
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Confirm',
      cancelLabel: options.cancelLabel ?? 'Cancel',
      tone: options.tone ?? 'primary',
    });

    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  public resolve(accepted: boolean): void {
    const done = this.resolver;
    this.resolver = null;
    this.dialogState.set(null);
    done?.(accepted);
  }
}
