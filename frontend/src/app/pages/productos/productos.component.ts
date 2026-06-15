import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Producto, ProductoRequest } from '../../models/app.models';
import { moneyValidator, preventMoneyKey, stockValidator } from '../../shared/form-utils';
import { ProductosService } from '../../services/productos.service';

@Component({
  selector: 'app-productos',
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe],
  templateUrl: './productos.component.html',
  styleUrl: './productos.component.css'
})
export class ProductosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly productosService = inject(ProductosService);

  productos: Producto[] = [];
  editandoId: number | null = null;
  loading = false;
  saving = false;
  error = '';
  success = '';

  readonly preventMoneyKey = preventMoneyKey;

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    categoria: ['Bebidas', Validators.required],
    precio_venta: [0, [moneyValidator(false)]],
    stock: [0, [stockValidator()]],
    stock_minimo: [5, [stockValidator()]],
    estado: ['ACTIVO' as Producto['estado'], Validators.required]
  });

  ngOnInit(): void {
    this.cargarProductos();
  }

  cargarProductos(): void {
    this.loading = true;
    this.error = '';

    this.productosService.listar().subscribe({
      next: (productos) => {
        this.productos = productos;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudieron cargar los productos';
        this.loading = false;
      }
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const producto = this.form.getRawValue() as ProductoRequest;
    const request$ = this.editandoId
      ? this.productosService.actualizar(this.editandoId, producto)
      : this.productosService.crear(producto);

    this.saving = true;
    this.error = '';
    this.success = '';

    request$.subscribe({
      next: () => {
        this.success = this.editandoId ? 'Producto actualizado correctamente' : 'Producto registrado correctamente';
        this.cancelarEdicion();
        this.cargarProductos();
        this.saving = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo guardar el producto';
        this.saving = false;
      }
    });
  }

  editar(producto: Producto): void {
    this.editandoId = producto.id;
    this.form.patchValue({
      nombre: producto.nombre,
      categoria: producto.categoria,
      precio_venta: producto.precio_venta,
      stock: producto.stock,
      stock_minimo: producto.stock_minimo,
      estado: producto.estado
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  eliminar(producto: Producto): void {
    const ok = confirm(`Eliminar producto ${producto.nombre}?`);
    if (!ok) return;

    this.productosService.eliminar(producto.id).subscribe({
      next: () => {
        this.success = 'Producto eliminado correctamente';
        this.cargarProductos();
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo eliminar el producto';
      }
    });
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.form.reset({
      nombre: '',
      categoria: 'Bebidas',
      precio_venta: 0,
      stock: 0,
      stock_minimo: 5,
      estado: 'ACTIVO'
    });
  }
}
