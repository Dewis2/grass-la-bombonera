import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ReservasCalendarioSemanalComponent } from '../../components/reservas-calendario-semanal/reservas-calendario-semanal.component';
import { BilleteraTipo, CobroReservaRequest, EstadoReserva, MetodoPago, Reserva, ReservaRequest, TipoTurno } from '../../models/app.models';
import {
  CELL_PHONE_PATTERN,
  NAME_PATTERN,
  moneyValidator,
  onlyDigitsInput,
  paymentSumMatches,
  preventMoneyKey,
  preventNumberInName,
  toMoney
} from '../../shared/form-utils';
import { ReservasService } from '../../services/reservas.service';

@Component({
  selector: 'app-reservas',
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe, ReservasCalendarioSemanalComponent],
  templateUrl: './reservas.component.html',
  styleUrl: './reservas.component.css'
})
export class ReservasComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly reservasService = inject(ReservasService);

  reservas: Reserva[] = [];
  editandoId: number | null = null;
  reservaCobro: Reserva | null = null;
  vista: 'lista' | 'calendario' = 'lista';
  weekStart = this.getStartOfWeek(new Date());
  loading = false;
  saving = false;
  charging = false;
  error = '';
  success = '';

  readonly preventMoneyKey = preventMoneyKey;
  readonly preventNumberInName = preventNumberInName;
  readonly onlyDigitsInput = onlyDigitsInput;

  readonly form = this.fb.group({
    cliente_nombre: ['', [Validators.required, Validators.pattern(NAME_PATTERN), Validators.maxLength(80)]],
    cliente_celular: ['', [Validators.required, Validators.pattern(CELL_PHONE_PATTERN)]],
    fecha: ['', Validators.required],
    hora_inicio: ['', Validators.required],
    hora_fin: ['', Validators.required],
    tipo_turno: ['DIA' as TipoTurno, Validators.required],
    adelanto_total: [0, [moneyValidator(true)]],
    metodo_adelanto: ['EFECTIVO' as MetodoPago],
    adelanto_efectivo: [0, [moneyValidator(true)]],
    adelanto_billetera: [0, [moneyValidator(true)]],
    billetera_tipo: ['YAPE' as BilleteraTipo],
    estado: ['Pendiente' as EstadoReserva, Validators.required],
    observacion: ['']
  });

  readonly cobroForm = this.fb.group({
    metodo_pago: ['EFECTIVO' as MetodoPago, Validators.required],
    monto_efectivo: [0, [moneyValidator(true)]],
    monto_billetera: [0, [moneyValidator(true)]],
    billetera_tipo: ['YAPE' as BilleteraTipo],
    observacion: ['']
  });

  ngOnInit(): void {
    this.cargarReservas();
  }

  get precioPorHora(): number {
    return this.form.controls.tipo_turno.value === 'NOCHE' ? 40 : 30;
  }

  get horasTotales(): number {
    const inicio = this.form.controls.hora_inicio.value;
    const fin = this.form.controls.hora_fin.value;
    if (!inicio || !fin) return 0;
    const minutes = this.timeToMinutes(fin) - this.timeToMinutes(inicio);
    return minutes > 0 ? minutes / 60 : 0;
  }

  get montoTotal(): number {
    return toMoney(this.precioPorHora * this.horasTotales);
  }

  get adelantoTotal(): number {
    return toMoney(this.form.controls.adelanto_total.value);
  }

  get saldoPendiente(): number {
    return toMoney(this.montoTotal - this.adelantoTotal);
  }

  get esAdelantoMixto(): boolean {
    return this.form.controls.metodo_adelanto.value === 'MIXTO' && this.adelantoTotal > 0;
  }

  get esCobroMixto(): boolean {
    return this.cobroForm.controls.metodo_pago.value === 'MIXTO';
  }

  get reservasSemana(): Reserva[] {
    const start = this.formatDate(this.weekStart);
    const endDate = new Date(this.weekStart);
    endDate.setDate(endDate.getDate() + 6);
    const end = this.formatDate(endDate);
    return this.reservas.filter((reserva) => reserva.fecha >= start && reserva.fecha <= end);
  }

  adelantoNoValido(): boolean {
    if (this.adelantoTotal > this.montoTotal) return true;
    if (this.esAdelantoMixto) {
      return !paymentSumMatches(
        this.adelantoTotal,
        this.form.controls.adelanto_efectivo.value,
        this.form.controls.adelanto_billetera.value
      );
    }
    return false;
  }

  cobroMixtoNoValido(): boolean {
    if (!this.esCobroMixto || !this.reservaCobro) return false;
    return !paymentSumMatches(
      this.reservaCobro.saldo_pendiente,
      this.cobroForm.controls.monto_efectivo.value,
      this.cobroForm.controls.monto_billetera.value
    );
  }

  cargarReservas(): void {
    this.loading = true;
    this.error = '';

    this.reservasService.listar().subscribe({
      next: (reservas) => {
        this.reservas = reservas;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudieron cargar las reservas';
        this.loading = false;
      }
    });
  }

  guardar(): void {
    if (this.form.invalid || this.adelantoNoValido()) {
      this.form.markAllAsTouched();
      this.error = this.adelantoNoValido()
        ? 'Revisa el adelanto: no puede superar el total y, si es mixto, debe cuadrar exactamente.'
        : 'Completa correctamente los datos de la reserva';
      return;
    }

    const reserva = this.buildReservaRequest();
    const request$ = this.editandoId
      ? this.reservasService.actualizar(this.editandoId, reserva)
      : this.reservasService.crear(reserva);

    this.saving = true;
    this.error = '';
    this.success = '';

    request$.subscribe({
      next: () => {
        this.success = this.editandoId ? 'Reserva actualizada correctamente' : 'Reserva registrada correctamente';
        this.cancelarEdicion();
        this.cargarReservas();
        this.saving = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo guardar la reserva';
        this.saving = false;
      }
    });
  }

  editar(reserva: Reserva): void {
    this.editandoId = reserva.id;
    this.form.patchValue({
      cliente_nombre: reserva.cliente_nombre,
      cliente_celular: reserva.cliente_celular,
      fecha: reserva.fecha,
      hora_inicio: reserva.hora_inicio,
      hora_fin: reserva.hora_fin,
      tipo_turno: reserva.tipo_turno,
      adelanto_total: reserva.adelanto_total,
      metodo_adelanto: reserva.metodo_adelanto || 'EFECTIVO',
      adelanto_efectivo: reserva.adelanto_efectivo,
      adelanto_billetera: reserva.adelanto_billetera,
      billetera_tipo: reserva.billetera_tipo || 'YAPE',
      estado: reserva.estado,
      observacion: reserva.observacion || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarReserva(reserva: Reserva): void {
    const request = this.requestFromReserva(reserva, 'Cancelada');
    this.reservasService.actualizar(reserva.id, request).subscribe({
      next: () => {
        this.success = 'Reserva cancelada correctamente';
        this.cargarReservas();
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo cancelar la reserva';
      }
    });
  }

  eliminar(reserva: Reserva): void {
    const ok = confirm(`Eliminar reserva de ${reserva.cliente_nombre}?`);
    if (!ok) return;

    this.reservasService.eliminar(reserva.id).subscribe({
      next: () => {
        this.success = 'Reserva eliminada correctamente';
        this.cargarReservas();
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo eliminar la reserva';
      }
    });
  }

  abrirCobro(reserva: Reserva): void {
    this.reservaCobro = reserva;
    this.cobroForm.reset({
      metodo_pago: 'EFECTIVO',
      monto_efectivo: 0,
      monto_billetera: 0,
      billetera_tipo: 'YAPE',
      observacion: ''
    });
  }

  cobrarReserva(): void {
    if (!this.reservaCobro) return;

    if (this.cobroForm.invalid || this.cobroMixtoNoValido()) {
      this.cobroForm.markAllAsTouched();
      this.error = this.cobroMixtoNoValido()
        ? 'En pago mixto, efectivo + billetera debe coincidir con el saldo pendiente'
        : 'Completa correctamente el cobro';
      return;
    }

    const form = this.cobroForm.getRawValue();
    const cobro: CobroReservaRequest = {
      metodo_pago: form.metodo_pago,
      monto_efectivo: this.esCobroMixto ? Number(form.monto_efectivo) : 0,
      monto_billetera: this.esCobroMixto ? Number(form.monto_billetera) : 0,
      billetera_tipo: this.esCobroMixto ? form.billetera_tipo : null,
      observacion: form.observacion || null
    };

    this.charging = true;
    this.error = '';
    this.reservasService.cobrar(this.reservaCobro.id, cobro).subscribe({
      next: () => {
        this.success = 'Reserva cobrada y marcada como pagada';
        this.reservaCobro = null;
        this.cargarReservas();
        this.charging = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo cobrar la reserva';
        this.charging = false;
      }
    });
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.form.reset({
      cliente_nombre: '',
      cliente_celular: '',
      fecha: '',
      hora_inicio: '',
      hora_fin: '',
      tipo_turno: 'DIA',
      adelanto_total: 0,
      metodo_adelanto: 'EFECTIVO',
      adelanto_efectivo: 0,
      adelanto_billetera: 0,
      billetera_tipo: 'YAPE',
      estado: 'Pendiente',
      observacion: ''
    });
  }

  semanaAnterior(): void {
    this.weekStart = this.addDays(this.weekStart, -7);
  }

  semanaSiguiente(): void {
    this.weekStart = this.addDays(this.weekStart, 7);
  }

  semanaActual(): void {
    this.weekStart = this.getStartOfWeek(new Date());
  }

  private buildReservaRequest(): ReservaRequest {
    const form = this.form.getRawValue();
    return {
      cliente_nombre: form.cliente_nombre.trim(),
      cliente_celular: form.cliente_celular.trim(),
      fecha: form.fecha,
      hora_inicio: form.hora_inicio,
      hora_fin: form.hora_fin,
      tipo_turno: form.tipo_turno,
      adelanto_total: Number(form.adelanto_total || 0),
      metodo_adelanto: this.adelantoTotal > 0 ? form.metodo_adelanto : null,
      adelanto_efectivo: this.esAdelantoMixto ? Number(form.adelanto_efectivo || 0) : 0,
      adelanto_billetera: this.esAdelantoMixto ? Number(form.adelanto_billetera || 0) : 0,
      billetera_tipo: this.esAdelantoMixto ? form.billetera_tipo : null,
      estado: form.estado,
      observacion: form.observacion || null
    };
  }

  private requestFromReserva(reserva: Reserva, estado: EstadoReserva): ReservaRequest {
    return {
      cliente_nombre: reserva.cliente_nombre,
      cliente_celular: reserva.cliente_celular,
      fecha: reserva.fecha,
      hora_inicio: reserva.hora_inicio,
      hora_fin: reserva.hora_fin,
      tipo_turno: reserva.tipo_turno,
      adelanto_total: reserva.adelanto_total,
      metodo_adelanto: reserva.metodo_adelanto,
      adelanto_efectivo: reserva.adelanto_efectivo,
      adelanto_billetera: reserva.adelanto_billetera,
      billetera_tipo: reserva.billetera_tipo,
      estado,
      observacion: reserva.observacion || null
    };
  }

  private timeToMinutes(value: string): number {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private getStartOfWeek(date: Date): Date {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = start.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diff);
    return start;
  }

  private addDays(date: Date, days: number): Date {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
