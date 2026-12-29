import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ConfirmDialogService } from './services/confirm-dialog.service';
import { LoadingService } from './services/loading.service';
import { ToastService } from './services/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
  },
})
export class App {
  private readonly router = inject(Router);
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);
  public readonly loadService = inject(LoadingService);
  public readonly toastService = inject(ToastService);
  public readonly confirmDialog = inject(ConfirmDialogService);

  private readonly navToggler = viewChild<ElementRef<HTMLButtonElement>>('navToggler');
  private readonly mainContent = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly dialogCancelBtn = viewChild<ElementRef<HTMLButtonElement>>('dialogCancelBtn');

  public readonly mobileNavOpen = signal<boolean>(false);
  public readonly currentPath = signal<string>('');
  public readonly routeAnnouncement = signal<string>('');

  private hasCompletedFirstNav = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const path = event.urlAfterRedirects.split('?')[0].split('#')[0];
        this.currentPath.set(path);
        this.closeMobileNav();

        if (this.hasCompletedFirstNav) {
          queueMicrotask(() => {
            this.mainContent()?.nativeElement.focus({ preventScroll: false });
            const title = typeof document !== 'undefined' ? document.title : '';
            if (title) {
              this.routeAnnouncement.set(`Navigated to ${title}`);
            }
          });
        } else {
          this.hasCompletedFirstNav = true;
        }
      });

    effect(() => {
      if (this.confirmDialog.activeDialog()) {
        queueMicrotask(() => this.dialogCancelBtn()?.nativeElement.focus());
      }
    });
  }

  public isExactPath(path: string): boolean {
    return this.currentPath() === path;
  }

  public toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  public closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  public onEscape(): void {
    if (this.confirmDialog.activeDialog()) {
      this.confirmDialog.resolve(false);
      return;
    }
    if (this.mobileNavOpen()) {
      this.closeMobileNav();
      this.navToggler()?.nativeElement.focus();
    }
  }

  public onDocumentPointerDown(event: Event): void {
    if (!this.mobileNavOpen()) {
      return;
    }
    const target = event.target as Node | null;
    const navbar = this.hostRef.nativeElement.querySelector('nav.ecom-navbar');
    if (navbar && target && !navbar.contains(target)) {
      this.closeMobileNav();
    }
  }
}
