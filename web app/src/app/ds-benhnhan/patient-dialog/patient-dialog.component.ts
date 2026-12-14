import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-patient-dialog',
  standalone: true,
  imports: [CdkTrapFocus],
  templateUrl: './patient-dialog.component.html',
  styleUrls: ['./patient-dialog.component.css']
})
export class PatientDialogComponent {
  @Input({ required: true }) kind!: 'patient' | 'dvkt' | 'thuoc';
  @Input({ required: true }) patient!: { ho_ten?: string; ma_bn?: string; ma_lk?: string };
  @Output() readonly closed = new EventEmitter<void>();
}
