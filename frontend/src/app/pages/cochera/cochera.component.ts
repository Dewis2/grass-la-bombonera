import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { BilleteraTipo, Cochera, CocheraRequest, MetodoPago } from '../../models/app.models';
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
import { CocheraService } from '../../services/cochera.service';

@Component({
  selector: 'app-cochera',
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe],
  templateUrl: './cochera.component.html',
  styleUrl: './cochera.component.css'
})
export class CocheraComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly cocheraService = inject(CocheraService);

  registros: Cochera[] = [];
  loading = false;
  saving = false;
  error = '';
  success = '';

  readonly preventMoneyKey = preventMoneyKey;
  readonly preventNumberInName = preventNumberInName;
  readonly onlyDigitsInput = onlyDigitsInput;

  readonly form = this.fb.group({
    cliente_nombre: ['', [Validators.pattern(NAME_PATTERN)]],
    cliente_celular: ['', [Validators.pattern(CELL_PHONE_PATTERN)]],
    placa: [''],
    fecha: [this.today(), Validators.required],
    hora_inicio: [''],
    hora_fin: [''],
    monto: [0, [moneyValidator(false)]],
    metodo_pago: ['EFECTIVO' as MetodoPago, Validators.required],
    monto_efectivo: [0, [moneyValidator(true)]],
    monto_billetera: [0, [moneyValidator(true)]],
    billetera_tipo: ['YAPE' as BilleteraTipo],
    observacion: ['']
  });

  ngOnInit(): void {
    this.cargarRegistros();
  }

  get monto(): number {
    return toMoney(this.form.controls.monto.value);
  }

  get esMixto(): boolean {
    return this.form.controls.metodo_pago.value === 'MIXTO';
  }

  pagoMixtoInvalido(): boolean {
    if (!this.esMixto) return false;
    return !paymentSumMatches(
      this.monto,
      this.form.controls.monto_efectivo.value,
      this.form.controls.monto_billetera.value
    );
  }

  cargarRegistros(): void {
    this.loading = true;
    this.error = '';
    this.cocheraService.listar().subscribe({
      next: (registros) => {
        this.registros = registros;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo cargar cochera';
        this.loading = false;
      }
    });
  }

  guardar(): void {
    if (this.form.invalid || this.pagoMixtoInvalido()) {
      this.form.markAllAsTouched();
      this.error = this.pagoMixtoInvalido()
        ? 'En pago mixto, efectivo + billetera debe coincidir con el monto'
        : 'Completa correctamente el registro de cochera';
      return;
    }

    const form = this.form.getRawValue();
    const request: CocheraRequest = {
      cliente_nombre: form.cliente_nombre || null,
      cliente_celular: form.cliente_celular || null,
      placa: form.placa || null,
      fecha: form.fecha,
      hora_inicio: form.hora_inicio || null,
      hora_fin: form.hora_fin || null,
      monto: Number(form.monto),
      metodo_pago: form.metodo_pago,
      monto_efectivo: this.esMixto ? Number(form.monto_efectivo) : 0,
      monto_billetera: this.esMixto ? Number(form.monto_billetera) : 0,
      billetera_tipo: this.esMixto ? form.billetera_tipo : null,
      observacion: form.observacion || null
    };

    this.saving = true;
    this.error = '';
    this.success = '';

    this.cocheraService.crear(request).subscribe({
      next: () => {
        this.success = 'Cobro de cochera registrado correctamente';
        this.form.reset({
          cliente_nombre: '',
          cliente_celular: '',
          placa: '',
          fecha: this.today(),
          hora_inicio: '',
          hora_fin: '',
          monto: 0,
          metodo_pago: 'EFECTIVO',
          monto_efectivo: 0,
          monto_billetera: 0,
          billetera_tipo: 'YAPE',
          observacion: ''
        });
        this.cargarRegistros();
        this.saving = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo registrar cochera';
        this.saving = false;
      }
    });
  }

  private today(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
