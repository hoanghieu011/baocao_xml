import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authSessionInterceptor } from './auth-session.interceptor';
import { AuthService } from './auth.service';

function createFakeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.signature`;
}

describe('authSessionInterceptor & AuthService roles', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(() => {
    localStorage.clear();
    routerSpy = jasmine.createSpyObj('Router', ['navigate'], { url: '/quan-tri/tai-khoan' });

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authSessionInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('tự động đăng xuất và chuyển về /login khi API nghiệp vụ trả về 401', () => {
    localStorage.setItem('token', createFakeJwt({ USER_ID: '1', ROLE: ['ADMIN'] }));

    let statusCode = 0;
    http.get('https://localhost:7037/api/TaiKhoan/metadata').subscribe({
      error: (err) => {
        statusCode = err.status;
      },
    });

    const req = httpMock.expectOne('https://localhost:7037/api/TaiKhoan/metadata');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusCode).toBe(401);
    expect(localStorage.getItem('token')).toBeNull();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('không điều hướng khi chính request đăng nhập /api/Login trả về 401', () => {
    http.post('https://localhost:7037/api/Login', { user_name: 'a', password: 'b' }).subscribe({
      error: () => {},
    });

    const req = httpMock.expectOne('https://localhost:7037/api/Login');
    req.flush({ message: 'Sai mật khẩu' }, { status: 401, statusText: 'Unauthorized' });

    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('chuẩn hóa đúng trường hợp 0 quyền, 1 quyền (không khớp chuỗi con) và nhiều quyền', () => {
    // 0 quyền
    localStorage.setItem('token', createFakeJwt({ USER_ID: '2' }));
    expect(authService.getRoles()).toEqual([]);
    expect(authService.hasRole('ADMIN')).toBeFalse();

    // 1 quyền: không được khớp chuỗi con BC_DIEM_CTKH trong BC_DIEM_CTKH_EXCEL
    localStorage.setItem('token', createFakeJwt({ USER_ID: '3', ROLE: 'BC_DIEM_CTKH_EXCEL' }));
    expect(authService.getRoles()).toEqual(['BC_DIEM_CTKH_EXCEL']);
    expect(authService.hasRole('BC_DIEM_CTKH_EXCEL')).toBeTrue();
    expect(authService.hasRole('BC_DIEM_CTKH')).toBeFalse();

    // Nhiều quyền (mảng từ jwt-decode)
    localStorage.setItem('token', createFakeJwt({ USER_ID: '1', ROLE: ['BC_DIEM_CTKH', 'ADMIN'] }));
    expect(authService.getRoles()).toEqual(['BC_DIEM_CTKH', 'ADMIN']);
    expect(authService.hasRole('ADMIN')).toBeTrue();
    expect(authService.isAdmin()).toBeTrue();
  });
});
