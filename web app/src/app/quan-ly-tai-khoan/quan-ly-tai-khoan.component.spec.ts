import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import {
  TaiKhoanItem,
  TaiKhoanMetadata,
  TaiKhoanService,
} from '../services/tai-khoan.service';
import { QuanLyTaiKhoanComponent } from './quan-ly-tai-khoan.component';

describe('QuanLyTaiKhoanComponent', () => {
  let component: QuanLyTaiKhoanComponent;
  let fixture: ComponentFixture<QuanLyTaiKhoanComponent>;
  let taiKhoanServiceSpy: jasmine.SpyObj<TaiKhoanService>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;

  const mockMetadata: TaiKhoanMetadata = {
    csytId: 42620,
    tenBenhVien: 'Bệnh viện Đa khoa Bình Lục',
    maxRoleLength: 255,
    userLevels: [
      { value: 1, label: 'Quản trị bệnh viện', description: 'Admin CSYT' },
      { value: 2, label: 'Nhập liệu', description: 'Nhập liệu' },
      { value: 3, label: 'Khoa', description: 'Khoa' },
    ],
    statuses: [
      { value: 1, label: 'Hoạt động' },
      { value: 0, label: 'Đã khóa' },
    ],
    permissionGroups: [
      {
        code: 'QUAN_TRI',
        name: 'Quản trị hệ thống',
        permissions: [
          { code: 'ADMIN', name: 'Quản trị bệnh viện', description: 'Admin', requires: [] },
        ],
      },
      {
        code: 'BENH_NHAN',
        name: 'Dữ liệu bệnh nhân (Bảo mật)',
        permissions: [
          { code: 'DS_BENHNHAN', name: 'Danh sách bệnh nhân', description: 'Xem BN', requires: [] },
        ],
      },
      {
        code: 'DIEM_KE_HOACH',
        name: 'Điểm kế hoạch & Tăng cường',
        permissions: [
          { code: 'DS_DIEMKEHOACH', name: 'Xem điểm kế hoạch', description: 'Xem', requires: [] },
          {
            code: 'ADD_DIEMKEHOACH',
            name: 'Thêm điểm kế hoạch',
            description: 'Thêm',
            requires: ['DS_DIEMKEHOACH', 'EDIT_TANGCUONG'],
          },
          { code: 'EDIT_TANGCUONG', name: 'Sửa tăng cường', description: 'Sửa TC', requires: [] },
        ],
      },
    ],
    rolePresets: [
      { code: 'KHOA', name: 'Mẫu Khoa', roles: ['DS_DIEMKEHOACH'] },
    ],
    dsKhoa: [{ orgId: 43360, orgName: 'Khoa Khám bệnh', maKhoa: 'K01' }],
  };

  const mockAccounts: TaiKhoanItem[] = [
    {
      userId: 1,
      userName: 'BLHNM.ADMIN',
      fullName: 'ADMIN',
      officerId: 426202,
      officerCode: 'BLHNM.ADMIN',
      officerName: 'Quản trị hệ thống bệnh viện',
      khoaId: 42621,
      tenKhoa: 'Quản trị hệ thống',
      maKhoa: null,
      userLevel: 1,
      tenLoaiTaiKhoan: 'Quản trị bệnh viện',
      csytId: 42620,
      tenBenhVien: 'Bệnh viện Đa khoa Bình Lục',
      status: 1,
      note: null,
      role: 'ADMIN',
      roles: ['ADMIN'],
      createdDatetime: '2026-03-16T13:29:55',
      isCurrentUser: true,
    },
    {
      userId: 3,
      userName: 'BLHNM.KBH',
      fullName: 'Khoa Khám bệnh',
      officerId: 426335,
      officerCode: 'BLCHNM.KBH',
      officerName: 'Khoa Khám bệnh',
      khoaId: 43360,
      tenKhoa: 'Khoa Khám bệnh',
      maKhoa: 'K01',
      userLevel: 3,
      tenLoaiTaiKhoan: 'Khoa / Đơn nguyên',
      csytId: 42620,
      tenBenhVien: 'Bệnh viện Đa khoa Bình Lục',
      status: 1,
      note: null,
      role: 'DS_DIEMKEHOACH',
      roles: ['DS_DIEMKEHOACH'],
      createdDatetime: '2026-05-13T08:22:11',
      isCurrentUser: false,
    },
  ];

  beforeEach(async () => {
    taiKhoanServiceSpy = jasmine.createSpyObj('TaiKhoanService', [
      'getMetadata',
      'getDsTaiKhoan',
      'getDsOfficerChon',
      'capNhatThongTin',
      'capNhatPhanQuyen',
      'capNhatTrangThai',
    ]);
    authServiceSpy = jasmine.createSpyObj('AuthService', ['logout']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    taiKhoanServiceSpy.getMetadata.and.returnValue(of(mockMetadata));
    taiKhoanServiceSpy.getDsOfficerChon.and.returnValue(
      of({
        items: [
          {
            officerId: 426335,
            officerCode: 'BLCHNM.KBH',
            officerName: 'Khoa Khám bệnh',
            khoaId: 43360,
            tenKhoa: 'Khoa Khám bệnh',
            maBacSi: null,
            officerType: 2,
          },
        ],
      })
    );
    taiKhoanServiceSpy.getDsTaiKhoan.and.returnValue(
      of({
        totalRecords: mockAccounts.length,
        pageIndex: 1,
        pageSize: 50,
        items: mockAccounts,
      })
    );
    taiKhoanServiceSpy.capNhatThongTin.and.returnValue(
      of({ message: 'Cập nhật thông tin tài khoản thành công.' })
    );
    taiKhoanServiceSpy.capNhatPhanQuyen.and.returnValue(
      of({ message: 'Cập nhật phân quyền tài khoản thành công.' })
    );
    taiKhoanServiceSpy.capNhatTrangThai.and.returnValue(
      of({ message: 'Khóa tài khoản thành công.' })
    );

    await TestBed.configureTestingModule({
      imports: [QuanLyTaiKhoanComponent],
      providers: [
        provideNoopAnimations(),
        { provide: TaiKhoanService, useValue: taiKhoanServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: Router, useValue: routerSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuanLyTaiKhoanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('tải metadata, danh sách và tự chọn tài khoản đầu tiên trên bảng trái', () => {
    expect(component).toBeTruthy();
    expect(component.metadata?.csytId).toBe(42620);
    expect(component.dsTaiKhoan.length).toBe(2);
    expect(component.selectedUser?.userId).toBe(1);
    expect(component.activeTab).toBe('info');
  });

  it('lọc trực tiếp theo cột trên bảng danh sách trái', () => {
    component.colFilterUserName = 'KBH';
    expect(component.displayedAccounts.length).toBe(1);
    expect(component.displayedAccounts[0].userName).toBe('BLHNM.KBH');

    component.clearColumnFilter('userName');
    expect(component.displayedAccounts.length).toBe(2);
  });

  it('không cho phép tự khóa tài khoản đang đăng nhập', () => {
    component.selectUser(mockAccounts[0]);
    component.requestToggleStatus();
    expect(component.pendingStatusConfirm).toBeNull();
  });

  it('không cho phép tự thu hồi quyền ADMIN trên Tab Phân quyền', () => {
    component.selectUser(mockAccounts[0]);
    component.setActiveTab('roles');
    component.startEditRoles();

    expect(component.isRoleDisabled('ADMIN')).toBeTrue();
    component.clearAllRoles();
    expect(component.selectedRoleSet.has('ADMIN')).toBeTrue();
  });

  it('tự động tick quyền phụ thuộc khi chọn ADD_DIEMKEHOACH trên Tab 2', () => {
    component.selectUser(mockAccounts[1]);
    component.setActiveTab('roles');
    component.startEditRoles();
    component.clearAllRoles();

    const addPerm = component.permissionMap['ADD_DIEMKEHOACH'];
    component.toggleRole(addPerm, true);

    expect(component.selectedRoleSet.has('ADD_DIEMKEHOACH')).toBeTrue();
    expect(component.selectedRoleSet.has('DS_DIEMKEHOACH')).toBeTrue();
    expect(component.selectedRoleSet.has('EDIT_TANGCUONG')).toBeTrue();

    component.saveRoles();
    expect(taiKhoanServiceSpy.capNhatPhanQuyen).toHaveBeenCalled();
  });

  it('sửa và lưu thông tin cơ bản trên Tab 1', () => {
    component.selectUser(mockAccounts[1]);
    component.startEditInfo();
    component.editFullName = 'Khoa Khám bệnh (cập nhật)';
    component.editNote = 'Ghi chú mới';
    component.saveBasicInfo();

    expect(taiKhoanServiceSpy.capNhatThongTin).toHaveBeenCalledWith(3, {
      fullName: 'Khoa Khám bệnh (cập nhật)',
      userLevel: 3,
      officerId: 426335,
      status: 1,
      note: 'Ghi chú mới',
    });
  });

  it('xác nhận khóa tài khoản thường inline trên Tab 1 (không dùng modal)', () => {
    component.selectUser(mockAccounts[1]);
    component.requestToggleStatus();
    expect(component.pendingStatusConfirm).toBe(0);

    component.confirmToggleStatus();
    expect(taiKhoanServiceSpy.capNhatTrangThai).toHaveBeenCalledWith(3, 0);
  });

  it('mặc định chỉ mở Quản trị hệ thống và Dữ liệu bệnh nhân, đóng các nhóm khác', () => {
    expect(component.isGroupExpanded('QUAN_TRI')).toBeTrue();
    expect(component.isGroupExpanded('BENH_NHAN')).toBeTrue();
    expect(component.isGroupExpanded('DIEM_KE_HOACH')).toBeFalse();

    component.toggleGroupExpand('QUAN_TRI');
    expect(component.isGroupExpanded('QUAN_TRI')).toBeFalse();

    component.expandAllGroups();
    expect(component.isGroupExpanded('QUAN_TRI')).toBeTrue();
    expect(component.isGroupExpanded('BENH_NHAN')).toBeTrue();
    expect(component.isGroupExpanded('DIEM_KE_HOACH')).toBeTrue();

    component.collapseAllGroups();
    expect(component.isGroupExpanded('QUAN_TRI')).toBeFalse();
    expect(component.isGroupExpanded('BENH_NHAN')).toBeFalse();
  });

  it('ẩn hoàn toàn khối chọn nhanh mẫu khỏi DOM trên Tab 2', () => {
    component.setActiveTab('roles');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent || '';
    expect(component.showRolePresets).toBeFalse();
    expect(text).not.toContain('Chọn nhanh mẫu:');
  });

  it('hiển thị các quyền con kế thừa từ ADMIN (đã tích, disabled) nhưng không ghi thừa vào danh sách lưu DB', () => {
    component.selectUser(mockAccounts[0]); // chỉ lưu ['ADMIN']
    component.setActiveTab('roles');
    component.startEditRoles();
    fixture.detectChanges();

    expect(component.isInheritedFromAdmin('DS_BENHNHAN')).toBeTrue();
    expect(component.isRoleEffective('DS_BENHNHAN')).toBeTrue();
    expect(component.isRoleDisabled('DS_BENHNHAN')).toBeTrue();
    expect(component.effectiveRoleCount).toBe(5);
    expect(component.joinedRolesLength).toBe('ADMIN'.length);

    component.saveRoles();
    expect(taiKhoanServiceSpy.capNhatPhanQuyen).toHaveBeenCalledWith(1, ['ADMIN']);
  });
});
