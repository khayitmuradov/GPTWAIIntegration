import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

/**
 * Surfaces HTTP failures as toasts, then re-throws so feature components can
 * still clear their loading state and show inline errors.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      toast.error(titleFor(error), messageFor(error));
      return throwError(() => error);
    }),
  );
};

function titleFor(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'Cannot reach the server';
  }
  if (error.status >= 500) {
    return 'Server error';
  }
  return 'Request failed';
}

function messageFor(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'Is the backend running on the configured API URL?';
  }
  if (typeof error.error === 'string' && error.error.trim()) {
    return error.error;
  }
  // ASP.NET Core ProblemDetails carries a human-readable `detail`.
  if (error.error?.detail) {
    return error.error.detail;
  }
  if (error.error?.message) {
    return error.error.message;
  }
  return `${error.status} ${error.statusText}`.trim();
}
