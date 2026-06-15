import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CategoriaGasto, Gasto, GastoRequest } from '../../models/app.models';
import { moneyValidator, preventMoneyKey } from '../../shared/form-utils';
import { GastosService } from '../../services/gastos.service';

@Component({
  selector: 'app-gastos',
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe],
  templateUrl: './gastos.component.html',
  styleUrl: './gastos.component.css'
})
export class GastosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly gastosService = inject(GastosService);

  gastos: Gasto[] = [];
  editandoId: number | null = null;
  loading = false;
  saving = false;
  error = '';
  success = '';

  readonly preventMoneyKey = preventMoneyKey;

  readonly form = this.fb.group({
    fecha: [this.today(), Validators.required],
    concepto: ['', [Validators.required, Validators.maxLength(120)]],
    categoria: ['COMPRA_SNACKS' as CategoriaGasto, Validators.required],
    monto: [0, [moneyValidator(false)]],
    metodo_salida: ['EFECTIVO' as GastoRequest['metodo_salida'], Validators.required],
    comprobante: ['NO' as GastoRequest['comprobante'], Validators.required],
    observacion: ['']
  });

  ngOnInit(): void {
    this.cargarGastos();
  }

  get totalGastos(): number {
    return this.gastos.reduce((sum, gasto) => sum + Number(gasto.monto || 0), 0);
  }

  get gastosPorCategoria(): Array<{ categoria: string; total: number }> {
    const grouped = new Map<string, number>();
    for (const gasto of this.gastos) {
      grouped.set(gasto.categoria, (grouped.get(gasto.categoria) || 0) + Number(gasto.monto || 0));
    }
    return [...grouped.entries()].map(([categoria, total]) => ({ categoria, total }));
  }

  cargarGastos(): void {
    this.loading = true;
    this.error = '';
    this.gastosService.listar().subscribe({
      next: (gastos) => {
        this.gastos = gastos;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudieron cargar los gastos';
        this.loading = false;
      }
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const gasto = this.form.getRawValue() as GastoRequest;
    const request$ = this.editandoId
      ? this.gastosService.actualizar(this.editandoId, gasto)
      : this.gastosService.crear(gasto);

    this.saving = true;
    this.error = '';
    this.success = '';
    request$.subscribe({
      next: () => {
        this.success = this.editandoId ? 'Gasto actualizado correctamente' : 'Gasto registrado correctamente';
        this.cancelarEdicion();
        this.cargarGastos();
        this.saving = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo guardar el gasto';
        this.saving = false;
      }
    });
  }

  editar(gasto: Gasto): void {
    this.editandoId = gasto.id;
    this.form.patchValue({
      fecha: gasto.fecha,
      concepto: gasto.concepto,
      categoria: gasto.categoria,
      monto: gasto.monto,
      metodo_salida: gasto.metodo_salida,
      comprobante: gasto.comprobante,
      observacion: gasto.observacion || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  eliminar(gasto: Gasto): void {
    const ok = confirm(`Eliminar gasto ${gasto.concepto}?`);
    if (!ok) return;

    this.gastosService.eliminar(gasto.id).subscribe({
      next: () => {
        this.success = 'Gasto eliminado correctamente';
        this.cargarGastos();
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo eliminar el gasto';
      }
    });
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.form.reset({
      fecha: this.today(),
      concepto: '',
      categoria: 'COMPRA_SNACKS',
      monto: 0,
      metodo_salida: 'EFECTIVO',
      comprobante: 'NO',
      observacion: ''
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
