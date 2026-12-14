import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import { ToastModule } from '@coreui/angular';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import {
  CapNhatThongTinCaNhanRequest,
  ThongTinCaNhan,
  ThongTinCaNhanService,
} from '../services/thong-tin-ca-nhan.service';

interface ToastItem {
  message: string;
  color: string;
  visible: boolean;
}

@Component({
  selector: 'app-user-info',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, ToastModule, DateInputComponent],
  templateUrl: './user-info.component.html',
  styleUrls: ['./user-info.component.css'],
})
export class UserInfoComponent implements OnInit {
  @ViewChild('birthDate') private birthDate?: NgModel;

  userInfo: ThongTinCaNhan | null = null;
  loading = false;
  saving = false;
  isEditing = false;
  errorMessage = '';

  // Trường thông tin cơ bản cho phép tự chỉnh sửa
  editFullName = '';
  editNgaySinh = '';
  editGioiTinh: number | null = null;
  editNote = '';

  readonly gioiTinhOptions = [
    { value: 1, label: 'Nam' },
    { value: 2, label: 'Nữ' },
    { value: 3, label: 'Khác' },
  ];

  toasts: ToastItem[] = [];

  constructor(
    private translate: TranslateService,
    private thongTinCaNhanService: ThongTinCaNhanService
  ) {
    this.translate.setDefaultLang('vi');
    const savedLang = localStorage.getItem('language') || 'vi';
    this.translate.use(savedLang);
  }

  ngOnInit(): void {
    this.loadThongTinCaNhan();
  }

  addToast(message: string, color: string = 'danger'): void {
    const toast: ToastItem = { message, color, visible: true };
    this.toasts.push(toast);
    setTimeout(() => {
      const idx = this.toasts.indexOf(toast);
      if (idx >= 0) {
        this.toasts.splice(idx, 1);
      }
    }, 3500);
  }

  loadThongTinCaNhan(): void {
    this.loading = true;
    this.errorMessage = '';
    this.thongTinCaNhanService.getThongTinCaNhan().subscribe({
      next: (res) => {
        this.userInfo = res?.data || null;
        this.syncFormFromData();
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = this.extractErrorMessage(err, 'Không thể tải thông tin cá nhân.');
      },
    });
  }

  startEdit(): void {
    if (!this.userInfo) return;
    this.errorMessage = '';
    this.syncFormFromData();
    this.isEditing = true;
  }

  cancelEdit(): void {
    if (this.saving) return;
    this.isEditing = false;
    this.errorMessage = '';
    this.syncFormFromData();
  }

  saveProfile(): void {
    if (!this.userInfo || !this.isEditing || this.saving) return;

    const fullName = this.editFullName.trim();
    if (!fullName) {
      this.errorMessage = 'Họ và tên hiển thị không được để trống.';
      return;
    }
    if (fullName.length > 255) {
      this.errorMessage = 'Họ và tên hiển thị không được vượt quá 255 ký tự.';
      return;
    }
    if (this.birthDate?.invalid) {
      this.errorMessage = 'Ngày sinh không hợp lệ. Nhập theo định dạng dd/MM/yyyy.';
      return;
    }

    const note = this.editNote.trim();
    if (note.length > 255) {
      this.errorMessage = 'Ghi chú không được vượt quá 255 ký tự.';
      return;
    }

    const payload: CapNhatThongTinCaNhanRequest = {
      fullName,
      ngaySinh: this.editNgaySinh ? this.editNgaySinh : null,
      gioiTinh: this.editGioiTinh !== null && this.editGioiTinh !== undefined ? Number(this.editGioiTinh) : null,
      note: note || null,
    };

    this.errorMessage = '';
    this.saving = true;

    this.thongTinCaNhanService.capNhatThongTinCaNhan(payload).subscribe({
      next: (res) => {
        this.saving = false;
        this.isEditing = false;
        if (res?.data) {
          this.userInfo = res.data;
          this.syncFormFromData();
          if (res.data.fullName) {
            localStorage.setItem('FULL_NAME', res.data.fullName);
          }
        }
        this.addToast(res?.message || 'Cập nhật thông tin cá nhân thành công.', 'success');
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = this.extractErrorMessage(err, 'Cập nhật thông tin cá nhân thất bại.');
      },
    });
  }

  getGioiTinh(gt: number | null | undefined): string {
    if (gt === 1) return 'Nam';
    if (gt === 2) return 'Nữ';
    if (gt === 3) return 'Khác';
    return '-';
  }

  formatDate(date: string | null | undefined): string {
    if (!date) return '-';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  private toDateInputValue(date: string | null | undefined): string {
    if (!date) return '';
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(date);
    if (match) return match[1];
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private syncFormFromData(): void {
    if (!this.userInfo) {
      this.editFullName = '';
      this.editNgaySinh = '';
      this.editGioiTinh = null;
      this.editNote = '';
      return;
    }

    this.editFullName = this.userInfo.fullName || '';
    this.editNgaySinh = this.toDateInputValue(this.userInfo.ngaySinh);
    this.editGioiTinh = this.userInfo.gioiTinh ?? null;
    this.editNote = this.userInfo.note || '';
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      if (typeof err.error === 'string' && err.error.trim()) {
        return err.error;
      }
      if (err.error?.message) {
        return err.error.message;
      }
    }
    return fallback;
  }
}
