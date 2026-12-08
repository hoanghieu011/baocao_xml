import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { HttpConfigService } from './http-config.service';

export interface ThongTinCaNhan {
  userId: number;
  userName: string;
  fullName: string | null;
  note: string | null;
  userLevel: number | null;
  tenLoaiTaiKhoan: string;
  csytId: number | null;
  tenBenhVien: string | null;
  createdDatetime: string | null;
  officerId: number | null;
  officerCode: string | null;
  officerName: string | null;
  ngaySinh: string | null;
  gioiTinh: number | null;
  maBacSi: string | null;
  khoaId: number | null;
  tenKhoa: string | null;
}

export interface CapNhatThongTinCaNhanRequest {
  fullName: string;
  ngaySinh: string | null;
  gioiTinh: number | null;
  note: string | null;
}

export interface CapNhatThongTinCaNhanResponse {
  message: string;
  data: ThongTinCaNhan;
}

@Injectable({
  providedIn: 'root',
})
export class ThongTinCaNhanService {
  private apiUrl = this.httpConfig.getApiUrl('ThongTinCaNhan');

  constructor(private http: HttpClient, private httpConfig: HttpConfigService) {}

  getThongTinCaNhan(): Observable<{ data: ThongTinCaNhan }> {
    return this.http.get<{ data: ThongTinCaNhan }>(this.apiUrl, {
      headers: this.httpConfig.getHeaders(),
    });
  }

  capNhatThongTinCaNhan(
    body: CapNhatThongTinCaNhanRequest
  ): Observable<CapNhatThongTinCaNhanResponse> {
    return this.http.put<CapNhatThongTinCaNhanResponse>(this.apiUrl, body, {
      headers: this.httpConfig.getHeaders(),
    });
  }
}
