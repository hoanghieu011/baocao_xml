import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import {
  ThongTinCaNhan,
  ThongTinCaNhanService,
} from '../services/thong-tin-ca-nhan.service';
import { UserInfoComponent } from './user-info.component';

describe('UserInfoComponent', () => {
  let component: UserInfoComponent;
  let fixture: ComponentFixture<UserInfoComponent>;
  let serviceSpy: jasmine.SpyObj<ThongTinCaNhanService>;

  const mockProfile: ThongTinCaNhan = {
    userId: 3,
    userName: 'BLHNM.KBH',
    fullName: 'Khoa Khám bệnh',
    note: null,
    userLevel: 3,
    tenLoaiTaiKhoan: 'Khoa / Đơn nguyên',
    csytId: 42620,
    tenBenhVien: 'Bệnh viện Đa khoa Bình Lục',
    createdDatetime: '2026-05-13T08:22:11',
    officerId: 426335,
    officerCode: 'BLCHNM.KBH',
    officerName: 'Khoa Khám bệnh',
    ngaySinh: '1990-05-12T00:00:00',
    gioiTinh: 2,
    maBacSi: null,
    khoaId: 43360,
    tenKhoa: 'Khoa Khám bệnh',
  };

  beforeEach(async () => {
    localStorage.clear();
    serviceSpy = jasmine.createSpyObj('ThongTinCaNhanService', [
      'getThongTinCaNhan',
      'capNhatThongTinCaNhan',
    ]);
    serviceSpy.getThongTinCaNhan.and.returnValue(of({ data: mockProfile }));
    serviceSpy.capNhatThongTinCaNhan.and.returnValue(
      of({
        message: 'Cập nhật thông tin cá nhân thành công.',
        data: {
          ...mockProfile,
          fullName: 'Khoa Khám bệnh - Cập nhật',
          ngaySinh: '1991-06-15T00:00:00',
          gioiTinh: 1,
          note: 'Ghi chú cá nhân',
        },
      })
    );

    await TestBed.configureTestingModule({
      imports: [UserInfoComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        { provide: ThongTinCaNhanService, useValue: serviceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserInfoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('tải thông tin cá nhân và hiển thị đúng ngày sinh, giới tính', () => {
    expect(component).toBeTruthy();
    expect(component.userInfo?.userName).toBe('BLHNM.KBH');
    expect(component.editNgaySinh).toBe('1990-05-12');
    expect(component.formatDate(component.userInfo?.ngaySinh)).toBe('12/05/1990');
    expect(component.getGioiTinh(component.userInfo?.gioiTinh)).toBe('Nữ');
    expect(component.getGioiTinh(null)).toBe('-');
  });

  it('hiển thị ngày sinh theo dd/MM/yyyy và lưu ngày theo yyyy-MM-dd', async () => {
    component.startEdit();
    expect(component.isEditing).toBeTrue();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('#user-info-ngay-sinh');
    expect(input.value).toBe('12/05/1990');
    input.value = '15/06/1991';
    input.dispatchEvent(new Event('input'));

    component.editFullName = 'Khoa Khám bệnh - Cập nhật';
    component.editGioiTinh = 1;
    component.editNote = 'Ghi chú cá nhân';
    component.saveProfile();

    expect(serviceSpy.capNhatThongTinCaNhan).toHaveBeenCalledWith({
      fullName: 'Khoa Khám bệnh - Cập nhật',
      ngaySinh: '1991-06-15',
      gioiTinh: 1,
      note: 'Ghi chú cá nhân',
    });
    expect(component.isEditing).toBeFalse();
    expect(localStorage.getItem('FULL_NAME')).toBe('Khoa Khám bệnh - Cập nhật');
  });

  it('không lưu ngày sinh không tồn tại', async () => {
    component.startEdit();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('#user-info-ngay-sinh');
    input.value = '31/02/1990';
    input.dispatchEvent(new Event('input'));
    component.saveProfile();

    expect(component.errorMessage).toContain('Ngày sinh không hợp lệ');
    expect(serviceSpy.capNhatThongTinCaNhan).not.toHaveBeenCalled();
  });

  it('báo lỗi và không gọi API khi để trống Họ và tên hiển thị', () => {
    component.startEdit();
    component.editFullName = '   ';
    component.saveProfile();

    expect(component.errorMessage).toContain('không được để trống');
    expect(serviceSpy.capNhatThongTinCaNhan).not.toHaveBeenCalled();
  });
});
