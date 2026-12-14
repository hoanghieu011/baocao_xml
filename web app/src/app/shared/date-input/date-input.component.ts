import { DomPortalOutlet, TemplatePortal } from '@angular/cdk/portal';
import {
  AfterViewInit, booleanAttribute, Component, DestroyRef, ElementRef, EventEmitter, inject, Input,
  Output, TemplateRef, ViewChild, ViewContainerRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor, FormControl, NG_VALIDATORS, NG_VALUE_ACCESSOR, ReactiveFormsModule,
  ValidationErrors, Validator,
} from '@angular/forms';
import { DateAdapter } from '@angular/material/core';
import { MatCalendar, MatCalendarHeader, MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_MOMENT_DATE_FORMATS, provideMomentDateAdapter } from '@angular/material-moment-adapter';
import type { Moment } from 'moment';

@Component({
  selector: 'app-date-input-calendar-header',
  standalone: true,
  imports: [MatCalendarHeader],
  template: `
    <mat-calendar-header />
    <ng-template #actions>
      <div class="date-input-calendar-actions d-flex justify-content-between px-3 pb-2">
        <button type="button" class="btn btn-sm btn-link border-0 text-decoration-none" (click)="select(null)">Clear</button>
        <button type="button" class="btn btn-sm btn-link border-0 text-decoration-none" [disabled]="!canSelectToday"
          (click)="select(today)">Today</button>
      </div>
    </ng-template>
  `,
})
class DateInputCalendarHeaderComponent implements AfterViewInit {
  @ViewChild('actions', { static: true }) private actions!: TemplateRef<unknown>;

  private readonly adapter = inject<DateAdapter<Moment>>(DateAdapter);
  private readonly calendar = inject<MatCalendar<Moment>>(MatCalendar);
  private readonly picker = inject<MatDatepicker<Moment>>(MatDatepicker);
  private readonly dateInput = inject(DateInputComponent);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly destroyRef = inject(DestroyRef);

  ngAfterViewInit(): void {
    // Chèn nút sau lưới ngày và giữ thao tác chọn ngày bằng một lần bấm.
    const outlet = new DomPortalOutlet(this.host.nativeElement.parentElement!);
    outlet.attach(new TemplatePortal(this.actions, this.viewContainer));
    this.destroyRef.onDestroy(() => outlet.dispose());
  }

  protected get today(): Moment {
    return this.adapter.today();
  }

  protected get canSelectToday(): boolean {
    const today = this.today;
    const { minDate, maxDate } = this.calendar;
    return this.adapter.sameDate(today, this.adapter.clampDate(today, minDate, maxDate));
  }

  protected select(date: Moment | null): void {
    this.dateInput.setCalendarDate(date);
    this.picker.close();
  }
}

@Component({
  selector: 'app-date-input',
  standalone: true,
  imports: [ReactiveFormsModule, MatDatepickerModule],
  templateUrl: './date-input.component.html',
  host: { class: 'd-block' },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: DateInputComponent, multi: true },
    { provide: NG_VALIDATORS, useExisting: DateInputComponent, multi: true },
    provideMomentDateAdapter({
      parse: { dateInput: 'DD/MM/YYYY' },
      display: { ...MAT_MOMENT_DATE_FORMATS.display, dateInput: 'DD/MM/YYYY' },
    }, { strict: true }),
  ],
})
export class DateInputComponent implements ControlValueAccessor, Validator {
  @Input() inputId?: string;
  @Input() label?: string;
  @Input() min?: string | null;
  @Input({ transform: booleanAttribute }) small = false;
  @Output() readonly dateChange = new EventEmitter<void>();

  protected readonly calendarHeader = DateInputCalendarHeaderComponent;
  protected readonly dateControl = new FormControl<Moment | null>(null);
  protected onTouched = () => {};

  private readonly adapter = inject<DateAdapter<Moment>>(DateAdapter);
  private value = '';
  private onChange = (_value: string) => {};
  private onValidatorChange = () => {};

  constructor() {
    this.dateControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(date => {
      const value = date?.format('YYYY-MM-DD') ?? '';
      if (value === this.value) {
        this.onValidatorChange();
        return;
      }
      this.value = value;
      this.onChange(value);
    });
  }

  writeValue(value: string | null): void {
    this.value = value ?? '';
    this.dateControl.setValue(this.adapter.deserialize(value), { emitEvent: false });
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) {
      this.dateControl.disable({ emitEvent: false });
    } else {
      this.dateControl.enable({ emitEvent: false });
    }
  }

  validate(): ValidationErrors | null {
    return this.dateControl.errors;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setCalendarDate(date: Moment | null): void {
    this.dateControl.setValue(date);
    this.commitDate();
  }

  protected commitDate(): void {
    this.onTouched();
    this.dateChange.emit();
  }
}
