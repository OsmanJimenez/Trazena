import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.apiUrl || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const auth = inject(AuthService);
  return from(auth.getIdToken()).pipe(
    switchMap((token) => {
      const authReq = token
        ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
        : req;

      return next(authReq).pipe(
        catchError((err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401 && token) {
            return from(auth.forceRefreshIdToken()).pipe(
              switchMap((freshToken) => {
                if (!freshToken) return throwError(() => err);
                const retried = req.clone({
                  setHeaders: { Authorization: `Bearer ${freshToken}` },
                });
                return next(retried);
              }),
            );
          }
          return throwError(() => err);
        }),
      );
    }),
  );
};
