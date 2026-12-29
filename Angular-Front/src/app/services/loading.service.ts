import { computed, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class LoadingService {
  private readonly activeRequests = signal<number>(0);
  private readonly visible = signal<boolean>(false);
  private showTimer: ReturnType<typeof setTimeout> | null = null;

  public readonly isLoading = computed(() => this.visible());

  public show(): void {
    const next = this.activeRequests() + 1;
    this.activeRequests.set(next);

    if (next === 1 && !this.visible() && this.showTimer === null) {
      this.showTimer = setTimeout(() => {
        this.showTimer = null;
        if (this.activeRequests() > 0) {
          this.visible.set(true);
        }
      }, 150);
    }
  }

  public hide(): void {
    const next = Math.max(0, this.activeRequests() - 1);
    this.activeRequests.set(next);

    if (next === 0) {
      if (this.showTimer !== null) {
        clearTimeout(this.showTimer);
        this.showTimer = null;
      }
      this.visible.set(false);
    }
  }
}
