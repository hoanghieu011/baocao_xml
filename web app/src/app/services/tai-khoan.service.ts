import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { HttpConfigService } from './http-config.service';

export interface DsTaiKhoanRequest {
  searchTerm?: string;
  userLevel?: number | null;
  status?: number | null;
  khoaId?: number | null;
  role?: string | null;
  pageNumber: number;
  pageSize: number;
}

export interface TaiKhoanItem {
  userId: number;
  userName: string;
  fullName: string | null;
  officerId: number | null;
  officerCode: string | null;
  officerName: string | null;
  khoaId: number | null;
  tenKhoa: string | null;
  maKhoa: string | null;
  userLevel: number | null;
  tenLoaiTaiKhoan: string;
  csytId: number | null;
  tenBenhVien: string | null;
  status: number;
  note: string | null;
  role: string;
  roles: string[];
  createdDatetime: string | null;
  isCurrentUser: boolean;
}

export interface DsTaiKhoanResponse {
  totalRecords: number;
  pageIndex: number;
  pageSize: number;
  items: TaiKhoanItem[];
}

export interface CapNhatThongTinTaiKhoanRequest {
  fullName: string;
  userLevel: number;
  officerId: number;
  status: number;
  note: string | null;
}

export interface OfficerChon {
  officerId: number;
  officerCode: string;
  officerName: string;
  khoaId: number | null;
  tenKhoa: string | null;
  maBacSi: string | null;
  officerType: number | null;
}

export interface UserLevelOption {
  value: number;
  label: string;
  description: string;
}

export interface StatusOption {
  value: number;
  label: string;
}

export interface PermissionItem {
  code: string;
  name: string;
  description: string;
  requires: string[];
  note?: string | null;
}

export interface PermissionGroup {
  code: string;
  name: string;
  permissions: PermissionItem[];
}

export interface RolePreset {
  code: string;
  name: string;
  roles: string[];
}

export interface KhoaOption {
  orgId: number;
  orgName: string;
  maKhoa: string | null;
}

export interface TaiKhoanMetadata {
  csytId: number;
  tenBenhVien: string;
  maxRoleLength: number;
  userLevels: UserLevelOption[];
  statuses: StatusOption[];
  permissionGroups: PermissionGroup[];
  rolePresets: RolePreset[];
  dsKhoa: KhoaOption[];
}

export interface CapNhatTaiKhoanResponse {
  message: string;
  requireRelogin?: boolean;
  data?: TaiKhoanItem;
}

@Injectable({
  providedIn: 'root',
})
export class TaiKhoanService {
  private apiUrl = this.httpConfig.getApiUrl('TaiKhoan');

  constructor(private http: HttpClient, private httpConfig: HttpConfigService) {}

  getMetadata(): Observable<TaiKhoanMetadata> {
    return this.http.get<TaiKhoanMetadata>(`${this.apiUrl}/metadata`, {
      headers: this.httpConfig.getHeaders(),
    });
  }

  getDsTaiKhoan(req: DsTaiKhoanRequest): Observable<DsTaiKhoanResponse> {
    return this.http.post<DsTaiKhoanResponse>(`${this.apiUrl}/ds_taikhoan`, req, {
      headers: this.httpConfig.getHeaders(),
    });
  }

  getChiTietTaiKhoan(userId: number): Observable<{ data: TaiKhoanItem }> {
    return this.http.get<{ data: TaiKhoanItem }>(`${this.apiUrl}/${userId}`, {
      headers: this.httpConfig.getHeaders(),
    });
  }

  getDsOfficerChon(term: string = '', khoaId?: number | null): Observable<{ items: OfficerChon[] }> {
    let params = new HttpParams();
    if (term.trim()) {
      params = params.set('term', term.trim());
    }
    if (khoaId && khoaId > 0) {
      params = params.set('khoaId', khoaId.toString());
    }
    return this.http.get<{ items: OfficerChon[] }>(`${this.apiUrl}/ds_officer_chon`, {
      params,
      headers: this.httpConfig.getHeaders(),
    });
  }

  capNhatThongTin(userId: number, body: CapNhatThongTinTaiKhoanRequest): Observable<CapNhatTaiKhoanResponse> {
    return this.http.put<CapNhatTaiKhoanResponse>(`${this.apiUrl}/${userId}`, body, {
      headers: this.httpConfig.getHeaders(),
    });
  }

  capNhatPhanQuyen(userId: number, roles: string[]): Observable<CapNhatTaiKhoanResponse> {
    return this.http.put<CapNhatTaiKhoanResponse>(
      `${this.apiUrl}/${userId}/phan-quyen`,
      { roles },
      { headers: this.httpConfig.getHeaders() }
    );
  }

  capNhatTrangThai(userId: number, status: number): Observable<CapNhatTaiKhoanResponse> {
    return this.http.patch<CapNhatTaiKhoanResponse>(
      `${this.apiUrl}/${userId}/trang-thai`,
      { status },
      { headers: this.httpConfig.getHeaders() }
    );
  }
}
