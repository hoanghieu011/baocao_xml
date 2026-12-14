import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { DateAdapter } from '@angular/material/core';
import { MatCalendarHarness } from '@angular/material/datepicker/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { DateInputComponent } from './date-input.component';

@Component({
  standalone: true,
  imports: [DateInputComponent, ReactiveFormsModule],
  template: '<app-date-input [formControl]="date" [min]="min" (dateChange)="committed = date.value" />',
})
class DateInputHostComponent {
  readonly date = new FormControl('2024-02-21', { nonNullable: true, validators: Validators.required });
  min = '2024-02-15';
  committed = '';
}

describe('DateInputComponent', () => {
  let fixture: ComponentFixture<DateInputHostComponent>;
  let host: DateInputHostComponent;
  let input: HTMLInputElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DateInputHostComponent],
      providers: [provideNoopAnimations()],
    });
    fixture = TestBed.createComponent(DateInputHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input');
  });

  function enterDate(value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function openCalendar(): Promise<Element> {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();
    fixture.detectChanges();
    await fixture.whenStable();
    return document.querySelector('mat-datepicker-content')!;
  }

  function getAction(calendar: Element, label: string): HTMLButtonElement {
    return Array.from(calendar.querySelectorAll('button')).find(button => button.textContent?.trim() === label)!;
  }

  function setToday(day: number): void {
    const adapter = fixture.debugElement.query(By.directive(DateInputComponent)).injector.get(DateAdapter);
    spyOn(adapter, 'today').and.returnValue(adapter.createDate(2024, 1, day));
  }

  it('hiển thị, kiểm tra và cập nhật ngày nhập bằng bàn phím', () => {
    expect(input.value).toBe('21/02/2024');
    enterDate('31/02/2024');
    expect(host.date.hasError('matDatepickerParse')).toBeTrue();

    enterDate('14/02/2024');
    expect(host.date.hasError('matDatepickerMin')).toBeTrue();

    enterDate('29/02/2024');
    input.dispatchEvent(new Event('change'));
    expect(host.date.valid).toBeTrue();
    expect(host.committed).toBe('2024-02-29');

    host.min = '2024-03-01';
    fixture.detectChanges();
    expect(host.date.hasError('matDatepickerMin')).toBeTrue();

    host.date.setValue('');
    expect(input.value).toBe('');
    expect(host.date.hasError('required')).toBeTrue();
  });

  it('chọn ngày từ lịch và trả về giá trị yyyy-MM-dd', async () => {
    await openCalendar();
    const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);
    const calendar = await loader.getHarness(MatCalendarHarness);

    await calendar.selectCell({ text: '26' });

    expect(input.value).toBe('26/02/2024');
    expect(host.committed).toBe('2024-02-26');
  });

  it('hiển thị lịch nền trắng, viền xám mỏng và hai nút không viền dưới lưới ngày', async () => {
    const wasThemed = document.body.classList.contains('app-theme');
    document.body.classList.add('app-theme');
    try {
      const calendar = await openCalendar();
      const style = getComputedStyle(calendar);
      const grid = calendar.querySelector('[role="grid"]')!;
      const gridBounds = grid.getBoundingClientRect();
      const midpoint = (gridBounds.left + gridBounds.right) / 2;
      const clear = getAction(calendar, 'Clear');
      const today = getAction(calendar, 'Today');

      expect(style.backgroundColor).toBe('rgb(255, 255, 255)');
      expect(style.borderTopWidth).toBe('1px');
      expect(style.borderTopColor).toBe(getComputedStyle(input).borderTopColor);
      expect(style.borderTopLeftRadius).toBe(getComputedStyle(input).borderTopLeftRadius);
      expect(clear.getBoundingClientRect().top).toBeGreaterThanOrEqual(gridBounds.bottom);
      expect(today.getBoundingClientRect().top).toBeGreaterThanOrEqual(gridBounds.bottom);
      expect(clear.getBoundingClientRect().right).toBeLessThan(midpoint);
      expect(today.getBoundingClientRect().left).toBeGreaterThan(midpoint);
      expect(getComputedStyle(clear).borderTopWidth).toBe('0px');
      expect(getComputedStyle(today).borderTopWidth).toBe('0px');
    } finally {
      document.body.classList.toggle('app-theme', wasThemed);
    }
  });

  it('xóa ngày khỏi ô nhập và form khi chọn Clear', async () => {
    host.committed = host.date.value;
    const calendar = await openCalendar();

    getAction(calendar, 'Clear').click();
    fixture.detectChanges();
    await fixture.whenRenderingDone();

    expect(input.value).toBe('');
    expect(host.date.hasError('required')).toBeTrue();
    expect(host.committed).toBe('');
    expect(calendar.isConnected).toBeFalse();
  });

  it('chọn ngày hiện tại và đóng lịch khi bấm Today', async () => {
    setToday(27);
    const calendar = await openCalendar();

    getAction(calendar, 'Today').click();
    fixture.detectChanges();
    await fixture.whenRenderingDone();

    expect(input.value).toBe('27/02/2024');
    expect(host.committed).toBe('2024-02-27');
    expect(calendar.isConnected).toBeFalse();
  });

  it('vô hiệu hóa Today khi ngày hiện tại nằm ngoài khoảng cho phép', async () => {
    setToday(14);
    const calendar = await openCalendar();

    expect(getAction(calendar, 'Today').disabled).toBeTrue();
    expect(host.date.value).toBe('2024-02-21');
  });
});
