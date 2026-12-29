import { HttpErrorResponse } from '@angular/common/http';

export function formatHttpError(err: unknown, fallbackMessage: string): string {
  console.error('[EcomHub HTTP error]', err);

  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Unable to connect right now. Check that the store server is running and try again.';
    }
    if (err.status === 400 || err.status === 422) {
      const serverMsg =
        typeof err.error === 'string' && err.error.trim().length > 0 && err.error.length < 180
          ? err.error.trim()
          : typeof err.error?.message === 'string' && err.error.message.trim().length > 0
            ? err.error.message.trim()
            : null;
      return serverMsg || 'Some entered details were rejected. Please review the form and try again.';
    }
    if (err.status === 404) {
      return 'The requested record or endpoint could not be found. Please try again.';
    }
    if (err.status === 502 || err.status === 503 || err.status === 504) {
      return 'The service is temporarily unavailable. Wait a moment and try again.';
    }
    if (err.status >= 500) {
      return 'Something went wrong while processing your request. Please try again.';
    }
  }

  return fallbackMessage;
}
