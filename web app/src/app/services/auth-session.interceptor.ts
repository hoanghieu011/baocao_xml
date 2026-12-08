import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Tự động đăng xuất và chuyển về trang đăng nhập khi backend trả về 401
 * (ví dụ: tài khoản bị khóa hoặc bị thay đổi phân quyền có hiệu lực tức thì).
 */
export const authSessionInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const normalizedUrl = req.url.split('?')[0].toLowerCase();
      const isLoginRequest = normalizedUrl.endsWith('/login');

      if (error.status === 401 && !isLoginRequest) {
        authService.logout();
        if (router.url !== '/login') {
          router.navigate(['/login']);
        }
      }

      return throwError(() => error);
    })
  );
};
