import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BorderDirective, TableDirective, ToastModule } from '@coreui/angular';
import { AuthService } from '../services/auth.service';
import {
  CapNhatThongTinTaiKhoanRequest,
  OfficerChon,
  PermissionGroup,
  PermissionItem,
  RolePreset,
  TaiKhoanItem,
  TaiKhoanMetadata,
  TaiKhoanService,
} from '../services/tai-khoan.service';

interface ToastItem {
  message: string;
  color: string;
  visible: boolean;
}

export type DetailTab = 'info' | 'roles';

@Component({
  selector: 'app-quan-ly-tai-khoan',
  standalone: true,
  imports: [CommonModule, FormsModule, TableDirective, BorderDirective, ToastModule],
  templateUrl: './quan-ly-tai-khoan.component.html',
  styleUrl: './quan-ly-tai-khoan.component.css',
})
export class QuanLyTaiKhoanComponent implements OnInit {
  Math = Math;

  metadata: TaiKhoanMetadata | null = null;
  allPermissions: PermissionItem[] = [];
  permissionMap: Record<string, PermissionItem> = {};

  dsTaiKhoan: TaiKhoanItem[] = [];
  dsOfficer: OfficerChon[] = [];

  // Bộ lọc thanh trên cùng (server-side)
  filterKhoaId: number | null = null;
  filterUserLevel: number | null = null;
  filterStatus: number | null = null;
  filterRole = '';

  // Bộ lọc nhanh ngay dưới tiêu đề từng cột của bảng trái
  colFilterUserName = '';
  colFilterFullName = '';
  colFilterKhoa = '';
  colFilterRole = '';

  // Phân trang
  pageNumber = 1;
  pageInput = 1;
  pageSize = 50;
  pageSizeOptions = [10, 25, 50, 100];
  totalRecords = 0;

  // Bố cục 2 tab bên phải
  activeTab: DetailTab = 'info';
  selectedUser: TaiKhoanItem | null = null;

  // Trạng thái tải / lưu
  loading = false;
  loadingMetadata = false;
  loadingOfficers = false;
  savingInfo = false;
  savingRoles = false;
  savingStatus = false;

  // Tab 1: Thông tin cơ bản
  isEditingInfo = false;
  editFullName = '';
  editUserLevel = 1;
  editOfficerId = 0;
  editStatus = 1;
  editNote = '';
  officerSearchTerm = '';
  editError = '';

  // Xác nhận khóa / mở khóa trực tiếp (không dùng modal)
  pendingStatusConfirm: number | null = null;

  // Tab 2: Phân quyền tài khoản (dạng danh sách đóng/mở theo nhóm)
  readonly showRolePresets = false;
  private readonly defaultExpandedGroupCodes = new Set<string>(['QUAN_TRI', 'BENH_NHAN']);
  isEditingRoles = false;
  selectedRoleSet = new Set<string>();
  expandedGroups = new Set<string>();
  roleError = '';

  toasts: ToastItem[] = [];

  constructor(
    private taiKhoanService: TaiKhoanService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadMetadata();
    this.loadOfficers();
    this.loadData(true);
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

  loadMetadata(): void {
    this.loadingMetadata = true;
    this.taiKhoanService.getMetadata().subscribe({
      next: (res) => {
        this.metadata = res;
        this.allPermissions = (res?.permissionGroups || []).reduce<PermissionItem[]>(
          (acc, group) => acc.concat(group.permissions || []),
          []
        );
        this.permissionMap = {};
        for (const p of this.allPermissions) {
          this.permissionMap[p.code] = p;
        }
        this.expandedGroups = new Set<string>(
          (res?.permissionGroups || [])
            .map((g) => g.code)
            .filter((code) => this.defaultExpandedGroupCodes.has(code))
        );
        this.loadingMetadata = false;
      },
      error: (err) => {
        this.loadingMetadata = false;
        this.addToast(this.extractErrorMessage(err, 'Không thể tải danh mục quản lý tài khoản.'));
      },
    });
  }

  loadOfficers(): void {
    this.loadingOfficers = true;
    this.taiKhoanService.getDsOfficerChon().subscribe({
      next: (res) => {
        this.dsOfficer = res?.items || [];
        this.loadingOfficers = false;
      },
      error: () => {
        this.loadingOfficers = false;
      },
    });
  }

  loadData(resetPage: boolean = false, preserveUserId?: number): void {
    if (resetPage) {
      this.pageNumber = 1;
      this.pageInput = 1;
    }

    const keepId = preserveUserId ?? this.selectedUser?.userId;
    this.loading = true;

    this.taiKhoanService
      .getDsTaiKhoan({
        userLevel: this.filterUserLevel,
        status: this.filterStatus,
        khoaId: this.filterKhoaId,
        role: this.filterRole || null,
        pageNumber: this.pageNumber,
        pageSize: this.pageSize,
      })
      .subscribe({
        next: (res) => {
          this.dsTaiKhoan = res?.items || [];
          this.totalRecords = res?.totalRecords ?? 0;
          this.pageInput = this.pageNumber;
          this.loading = false;

          const matched = keepId
            ? this.dsTaiKhoan.find((u) => u.userId === keepId) || null
            : null;
          const nextSelection = matched || this.dsTaiKhoan[0] || null;
          this.selectUser(nextSelection);
        },
        error: (err) => {
          this.loading = false;
          this.addToast(this.extractErrorMessage(err, 'Không thể tải danh sách tài khoản.'));
        },
      });
  }

  get displayedAccounts(): TaiKhoanItem[] {
    const fUser = this.colFilterUserName.trim().toLowerCase();
    const fName = this.colFilterFullName.trim().toLowerCase();
    const fKhoa = this.colFilterKhoa.trim().toLowerCase();
    const fRole = this.colFilterRole.trim().toLowerCase();

    if (!fUser && !fName && !fKhoa && !fRole) {
      return this.dsTaiKhoan;
    }

    return this.dsTaiKhoan.filter((item) => {
      if (fUser && !item.userName.toLowerCase().includes(fUser)) {
        return false;
      }
      if (fName && !(item.fullName || '').toLowerCase().includes(fName)) {
        return false;
      }
      if (fKhoa) {
        const deptText = `${item.tenKhoa || ''} ${item.officerName || ''} ${item.officerCode || ''}`.toLowerCase();
        if (!deptText.includes(fKhoa)) {
          return false;
        }
      }
      if (fRole && !(item.role || '').toLowerCase().includes(fRole)) {
        return false;
      }
      return true;
    });
  }

  clearColumnFilter(field: 'userName' | 'fullName' | 'khoa' | 'role'): void {
    if (field === 'userName') this.colFilterUserName = '';
    if (field === 'fullName') this.colFilterFullName = '';
    if (field === 'khoa') this.colFilterKhoa = '';
    if (field === 'role') this.colFilterRole = '';
  }

  resetAllFilters(): void {
    this.filterKhoaId = null;
    this.filterUserLevel = null;
    this.filterStatus = null;
    this.filterRole = '';
    this.colFilterUserName = '';
    this.colFilterFullName = '';
    this.colFilterKhoa = '';
    this.colFilterRole = '';
    this.loadData(true);
  }

  selectUser(item: TaiKhoanItem | null): void {
    this.selectedUser = item;
    this.isEditingInfo = false;
    this.isEditingRoles = false;
    this.editError = '';
    this.roleError = '';
    this.pendingStatusConfirm = null;
    this.syncFormsFromSelectedUser();
  }

  setActiveTab(tab: DetailTab): void {
    this.activeTab = tab;
    this.pendingStatusConfirm = null;
  }

  private syncFormsFromSelectedUser(): void {
    if (!this.selectedUser) {
      this.editFullName = '';
      this.editUserLevel = 1;
      this.editOfficerId = 0;
      this.editStatus = 1;
      this.editNote = '';
      this.officerSearchTerm = '';
      this.selectedRoleSet = new Set<string>();
      return;
    }

    this.editFullName = this.selectedUser.fullName || '';
    this.editUserLevel =
      this.selectedUser.userLevel && [1, 2, 3].includes(this.selectedUser.userLevel)
        ? this.selectedUser.userLevel
        : 1;
    this.editOfficerId = this.selectedUser.officerId || 0;
    this.editStatus = this.selectedUser.status === 1 ? 1 : 0;
    this.editNote = this.selectedUser.note || '';
    this.officerSearchTerm = '';
    this.selectedRoleSet = new Set<string>(this.selectedUser.roles || []);
  }

  // ----- Phân trang -----

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  get rangeStart(): number {
    if (this.totalRecords === 0 || this.dsTaiKhoan.length === 0) return 0;
    return (this.pageNumber - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    if (this.totalRecords === 0 || this.dsTaiKhoan.length === 0) return 0;
    return Math.min(this.totalRecords, (this.pageNumber - 1) * this.pageSize + this.dsTaiKhoan.length);
  }

  goToFirstPage(): void {
    if (this.pageNumber > 1) {
      this.pageNumber = 1;
      this.loadData(false);
    }
  }

  onPrev(): void {
    if (this.pageNumber > 1) {
      this.pageNumber--;
      this.loadData(false);
    }
  }

  onNext(): void {
    if (this.pageNumber < this.totalPages) {
      this.pageNumber++;
      this.loadData(false);
    }
  }

  goToLastPage(): void {
    if (this.pageNumber < this.totalPages) {
      this.pageNumber = this.totalPages;
      this.loadData(false);
    }
  }

  goToInputPage(): void {
    const target = Math.max(1, Math.min(this.totalPages, Number(this.pageInput) || 1));
    this.pageInput = target;
    if (target !== this.pageNumber) {
      this.pageNumber = target;
      this.loadData(false);
    }
  }

  onPageSizeChange(newSize: number): void {
    this.pageSize = Number(newSize) || 50;
    this.loadData(true);
  }

  getPermissionLabel(code: string): string {
    return this.permissionMap[code]?.name || code;
  }

  formatDateTime(val: string | null): string {
    if (!val) return '-';
    const d = new Date(val);
    if (isNaN(d.getTime())) return '-';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  }

  // ----- Tab 1: Thông tin cơ bản -----

  startEditInfo(): void {
    if (!this.selectedUser) return;
    this.pendingStatusConfirm = null;
    this.editError = '';
    this.syncFormsFromSelectedUser();
    this.isEditingInfo = true;
  }

  cancelEditInfo(): void {
    if (this.savingInfo) return;
    this.isEditingInfo = false;
    this.editError = '';
    this.syncFormsFromSelectedUser();
  }

  get filteredOfficers(): OfficerChon[] {
    const term = this.officerSearchTerm.trim().toLowerCase();
    const result = term
      ? this.dsOfficer.filter(
          (o) =>
            o.officerName.toLowerCase().includes(term) ||
            o.officerCode.toLowerCase().includes(term) ||
            (o.tenKhoa || '').toLowerCase().includes(term) ||
            (o.maBacSi || '').toLowerCase().includes(term)
        )
      : [...this.dsOfficer];

    if (
      this.selectedUser?.officerId &&
      !result.some((o) => o.officerId === this.selectedUser!.officerId)
    ) {
      const existing = this.dsOfficer.find((o) => o.officerId === this.selectedUser!.officerId);
      if (existing) {
        result.unshift(existing);
      } else {
        result.unshift({
          officerId: this.selectedUser.officerId,
          officerCode: this.selectedUser.officerCode || String(this.selectedUser.officerId),
          officerName: this.selectedUser.officerName || '(Cán bộ hiện tại)',
          khoaId: this.selectedUser.khoaId,
          tenKhoa: this.selectedUser.tenKhoa,
          maBacSi: null,
          officerType: null,
        });
      }
    }

    return result;
  }

  get selectedOfficer(): OfficerChon | null {
    const id = Number(this.editOfficerId);
    if (!id) return null;
    return this.filteredOfficers.find((o) => o.officerId === id) || null;
  }

  get selectedUserLevelDescription(): string {
    const found = this.metadata?.userLevels?.find((x) => x.value === Number(this.editUserLevel));
    return found?.description || '';
  }

  onEditStatusCheckboxChange(checked: boolean): void {
    if (!this.isEditingInfo || this.selectedUser?.isCurrentUser) return;
    this.editStatus = checked ? 1 : 0;
  }

  saveBasicInfo(): void {
    if (!this.selectedUser || !this.isEditingInfo || this.savingInfo) return;

    const fullName = this.editFullName.trim();
    if (!fullName) {
      this.editError = 'Họ và tên không được để trống.';
      return;
    }
    if (fullName.length > 255) {
      this.editError = 'Họ và tên không được vượt quá 255 ký tự.';
      return;
    }

    const note = this.editNote.trim();
    if (note.length > 255) {
      this.editError = 'Ghi chú không được vượt quá 255 ký tự.';
      return;
    }

    const officerId = Number(this.editOfficerId);
    if (!officerId || officerId <= 0) {
      this.editError = 'Vui lòng chọn cán bộ liên kết hợp lệ.';
      return;
    }

    const status = Number(this.editStatus);
    if (this.selectedUser.isCurrentUser && status === 0) {
      this.editError = 'Không thể tự khóa tài khoản đang đăng nhập.';
      return;
    }

    const payload: CapNhatThongTinTaiKhoanRequest = {
      fullName,
      userLevel: Number(this.editUserLevel),
      officerId,
      status,
      note: note || null,
    };

    const targetId = this.selectedUser.userId;
    this.editError = '';
    this.savingInfo = true;

    this.taiKhoanService.capNhatThongTin(targetId, payload).subscribe({
      next: (res) => {
        this.savingInfo = false;
        this.isEditingInfo = false;

        if (res?.requireRelogin) {
          this.addToast(
            'Thông tin phiên của bạn đã thay đổi. Vui lòng đăng nhập lại để áp dụng.',
            'warning'
          );
          this.handleSelfRelogin();
          return;
        }

        this.addToast(res?.message || 'Cập nhật thông tin tài khoản thành công.', 'success');
        this.loadData(false, targetId);
      },
      error: (err) => {
        this.savingInfo = false;
        this.editError = this.extractErrorMessage(err, 'Cập nhật thông tin tài khoản thất bại.');
      },
    });
  }

  // ----- Khóa / Mở khóa inline -----

  requestToggleStatus(): void {
    if (!this.selectedUser) return;
    if (this.selectedUser.isCurrentUser && this.selectedUser.status === 1) {
      this.addToast('Không thể tự khóa tài khoản đang đăng nhập.', 'warning');
      return;
    }
    this.pendingStatusConfirm = this.selectedUser.status === 1 ? 0 : 1;
  }

  cancelToggleStatus(): void {
    if (this.savingStatus) return;
    this.pendingStatusConfirm = null;
  }

  confirmToggleStatus(): void {
    if (!this.selectedUser || this.pendingStatusConfirm === null || this.savingStatus) return;

    const userId = this.selectedUser.userId;
    const nextStatus = this.pendingStatusConfirm;
    this.savingStatus = true;

    this.taiKhoanService.capNhatTrangThai(userId, nextStatus).subscribe({
      next: (res) => {
        this.savingStatus = false;
        this.pendingStatusConfirm = null;
        this.addToast(
          res?.message ||
            (nextStatus === 1 ? 'Mở khóa tài khoản thành công.' : 'Khóa tài khoản thành công.'),
          'success'
        );
        this.loadData(false, userId);
      },
      error: (err) => {
        this.savingStatus = false;
        this.pendingStatusConfirm = null;
        this.addToast(this.extractErrorMessage(err, 'Không thể cập nhật trạng thái tài khoản.'));
      },
    });
  }

  // ----- Tab 2: Phân quyền tài khoản (đóng/mở nhóm quyền) -----

  isGroupExpanded(groupCode: string): boolean {
    return this.expandedGroups.has(groupCode);
  }

  toggleGroupExpand(groupCode: string): void {
    if (this.expandedGroups.has(groupCode)) {
      this.expandedGroups.delete(groupCode);
    } else {
      this.expandedGroups.add(groupCode);
    }
  }

  expandAllGroups(): void {
    this.expandedGroups = new Set<string>(
      (this.metadata?.permissionGroups || []).map((g) => g.code)
    );
  }

  collapseAllGroups(): void {
    this.expandedGroups.clear();
  }

  startEditRoles(): void {
    if (!this.selectedUser) return;
    this.roleError = '';
    this.selectedRoleSet = new Set<string>(this.selectedUser.roles || []);
    this.isEditingRoles = true;
  }

  cancelEditRoles(): void {
    if (this.savingRoles) return;
    this.isEditingRoles = false;
    this.roleError = '';
    this.selectedRoleSet = new Set<string>(this.selectedUser?.roles || []);
  }

  get maxRoleLength(): number {
    return this.metadata?.maxRoleLength || 255;
  }

  get joinedRolesLength(): number {
    return Array.from(this.selectedRoleSet).join(',').length;
  }

  get isRoleLengthExceeded(): boolean {
    return this.joinedRolesLength > this.maxRoleLength;
  }

  get hasAdminSelected(): boolean {
    return this.selectedRoleSet.has('ADMIN');
  }

  isInheritedFromAdmin(code: string): boolean {
    return code !== 'ADMIN' && this.hasAdminSelected;
  }

  isRoleEffective(code: string): boolean {
    return this.selectedRoleSet.has(code) || this.isInheritedFromAdmin(code);
  }

  get effectiveRoleCount(): number {
    if (this.hasAdminSelected && this.allPermissions.length > 0) {
      return this.allPermissions.length;
    }
    return this.selectedRoleSet.size;
  }

  get missingDependencies(): { permission: string; missing: string[] }[] {
    if (this.hasAdminSelected) {
      return [];
    }
    const warnings: { permission: string; missing: string[] }[] = [];
    for (const code of this.selectedRoleSet) {
      const perm = this.permissionMap[code];
      if (!perm?.requires || perm.requires.length === 0) continue;
      const missing = perm.requires.filter((req) => !this.selectedRoleSet.has(req));
      if (missing.length > 0) {
        warnings.push({ permission: code, missing });
      }
    }
    return warnings;
  }

  isRoleSelected(code: string): boolean {
    return this.selectedRoleSet.has(code);
  }

  isRoleDisabled(code: string): boolean {
    if (!this.isEditingRoles) return true;
    if (this.selectedUser?.isCurrentUser && code === 'ADMIN') return true;
    if (this.isInheritedFromAdmin(code)) return true;
    return false;
  }

  isGroupActionDisabled(group: PermissionGroup): boolean {
    if (!this.isEditingRoles) return true;
    return group.permissions.every((p) => this.isRoleDisabled(p.code));
  }

  toggleRole(perm: PermissionItem, checked: boolean): void {
    if (this.isRoleDisabled(perm.code)) {
      return;
    }

    if (checked) {
      this.selectedRoleSet.add(perm.code);
      for (const reqCode of perm.requires || []) {
        this.selectedRoleSet.add(reqCode);
      }
    } else {
      this.selectedRoleSet.delete(perm.code);
    }
  }

  countSelectedInGroup(group: PermissionGroup): number {
    return group.permissions.filter((p) => this.isRoleEffective(p.code)).length;
  }

  isGroupAllSelected(group: PermissionGroup): boolean {
    return (
      group.permissions.length > 0 &&
      group.permissions.every((p) => this.isRoleEffective(p.code))
    );
  }

  toggleGroup(group: PermissionGroup, event?: Event): void {
    event?.stopPropagation();
    if (this.isGroupActionDisabled(group)) return;
    const selectAll = !this.isGroupAllSelected(group);
    for (const perm of group.permissions) {
      if (this.isRoleDisabled(perm.code)) continue;
      if (selectAll) {
        this.selectedRoleSet.add(perm.code);
        for (const reqCode of perm.requires || []) {
          this.selectedRoleSet.add(reqCode);
        }
      } else {
        this.selectedRoleSet.delete(perm.code);
      }
    }
  }

  applyPreset(preset: RolePreset): void {
    if (!this.isEditingRoles) return;
    this.selectedRoleSet = new Set<string>(preset.roles || []);
    if (this.selectedUser?.isCurrentUser) {
      this.selectedRoleSet.add('ADMIN');
    }
  }

  clearAllRoles(): void {
    if (!this.isEditingRoles) return;
    this.selectedRoleSet.clear();
    if (this.selectedUser?.isCurrentUser) {
      this.selectedRoleSet.add('ADMIN');
    }
  }

  saveRoles(): void {
    if (!this.selectedUser || !this.isEditingRoles || this.savingRoles) return;

    if (this.isRoleLengthExceeded) {
      this.roleError = `Tổng độ dài danh sách quyền vượt quá ${this.maxRoleLength} ký tự.`;
      return;
    }

    const targetId = this.selectedUser.userId;
    const roles = Array.from(this.selectedRoleSet);
    this.roleError = '';
    this.savingRoles = true;

    this.taiKhoanService.capNhatPhanQuyen(targetId, roles).subscribe({
      next: (res) => {
        this.savingRoles = false;
        this.isEditingRoles = false;

        if (res?.requireRelogin) {
          this.addToast(
            'Phân quyền tài khoản của bạn đã thay đổi. Vui lòng đăng nhập lại.',
            'warning'
          );
          this.handleSelfRelogin();
          return;
        }

        this.addToast(res?.message || 'Cập nhật phân quyền tài khoản thành công.', 'success');
        this.loadData(false, targetId);
      },
      error: (err) => {
        this.savingRoles = false;
        this.roleError = this.extractErrorMessage(err, 'Cập nhật phân quyền thất bại.');
      },
    });
  }

  private handleSelfRelogin(): void {
    setTimeout(() => {
      this.authService.logout();
      this.router.navigate(['/login']);
    }, 900);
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
