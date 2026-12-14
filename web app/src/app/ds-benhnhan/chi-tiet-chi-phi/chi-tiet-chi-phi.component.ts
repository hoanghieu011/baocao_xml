import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dvkt, Thuoc } from '../../services/benh-nhan.service';
import { PatientDialogComponent } from '../patient-dialog/patient-dialog.component';

function formatThuocNote({ donViTinh, dangBaoChe, hamLuong, duongDung }: Thuoc): string {
  return [
    donViTinh,
    dangBaoChe && `Dạng bào chế: ${dangBaoChe}`,
    hamLuong && `Hàm lượng: ${hamLuong}`,
    duongDung && `Đường dùng: ${duongDung}`
  ].filter(Boolean).join(' · ');
}

function toDetailRow(item: Dvkt | Thuoc) {
  const isThuoc = 'tenThuoc' in item;

  return {
    stt: item.stt,
    name: isThuoc ? item.tenThuoc : item.tenDichVu,
    note: isThuoc ? formatThuocNote(item) : '',
    soLuong: item.soLuong,
    donGia: isThuoc ? item.donGia : item.giaTien,
    giaTriBh: isThuoc ? item.thanhTienBh : item.giaBh,
    bhytTra: item.bhytTra,
    bncct: item.bncct,
    bnTra: item.bnTra,
    tyLeThanhToan: item.tyLeThanhToan
  };
}

@Component({
  selector: 'app-chi-tiet-chi-phi',
  standalone: true,
  imports: [CommonModule, FormsModule, PatientDialogComponent],
  templateUrl: './chi-tiet-chi-phi.component.html',
  styleUrls: ['./chi-tiet-chi-phi.component.css']
})
export class ChiTietChiPhiComponent {
  @Input({ required: true }) kind!: 'dvkt' | 'thuoc';
  @Input({ required: true }) patient!: { ho_ten?: string; ma_bn?: string };
  @Input({ required: true }) pageNumber!: number;
  @Input({ required: true }) pageSize!: number;
  @Input({ required: true }) pageSizeOptions!: number[];
  @Input({ required: true }) totalRecords!: number;
  @Input({ required: true }) loading!: boolean;
  @Input({ required: true }) loadError!: boolean;
  @Input({ required: true }) set items(items: Dvkt[] | Thuoc[]) {
    this.rows = items.map(toDetailRow);
  }

  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly previousPage = new EventEmitter<void>();
  @Output() readonly nextPage = new EventEmitter<void>();
  @Output() readonly pageSizeChange = new EventEmitter<number>();
  @Output() readonly retry = new EventEmitter<void>();

  rows: ReturnType<typeof toDetailRow>[] = [];

  get title(): string {
    return this.kind === 'dvkt' ? 'Dịch vụ kỹ thuật' : 'Thuốc';
  }

  get offset(): number {
    return (this.pageNumber - 1) * this.pageSize;
  }
}
